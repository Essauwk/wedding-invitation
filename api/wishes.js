import { neon } from '@neondatabase/serverless';
import { del } from '@vercel/blob';
import crypto from 'node:crypto';

let tableReady = false;

function getSql() {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!url) return null;
  return neon(url);
}

async function ensureTable(sql) {
  if (tableReady) return;
  await sql`
    CREATE TABLE IF NOT EXISTS wishes (
      id BIGSERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      message TEXT NOT NULL DEFAULT '',
      video_url TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  tableReady = true;
}

function isAdmin(req) {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) return false;
  const provided = String(req.headers['x-admin-pass'] || '');
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const sql = getSql();
  if (!sql) {
    return res.status(503).json({
      error: 'Database not configured. Add DATABASE_URL from Neon in Vercel Environment Variables.',
    });
  }

  try {
    await ensureTable(sql);

    if (req.method === 'GET') {
      const wantsAdmin = req.query?.admin === '1' || req.query?.admin === 'true';
      if (wantsAdmin) {
        if (!process.env.ADMIN_PASSWORD) {
          return res.status(503).json({ error: 'ADMIN_PASSWORD is not configured in Vercel Environment Variables.' });
        }
        if (!isAdmin(req)) {
          return res.status(401).json({ error: 'Incorrect password.' });
        }
        const rows = await sql`
          SELECT id, name, message, video_url, created_at
          FROM wishes
          ORDER BY created_at DESC
          LIMIT 500
        `;
        return res.status(200).json({ wishes: rows });
      }

      // Public homepage floating sky: text wishes only (private videos stay hidden!)
      const rows = await sql`
        SELECT id, name, message, created_at
        FROM wishes
        WHERE LENGTH(TRIM(message)) > 0
        ORDER BY created_at DESC
        LIMIT 24
      `;
      return res.status(200).json({ wishes: rows.reverse() });
    }

    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      const name = String(body.name || '').trim().slice(0, 80);
      const message = String(body.message || '').trim().slice(0, 300);
      const videoUrl = String(body.videoUrl || '').trim().slice(0, 600);

      if (!name) {
        return res.status(400).json({ error: 'Please enter your name.' });
      }
      if (!message && !videoUrl) {
        return res.status(400).json({ error: 'Please write a wish or record a video.' });
      }
      if (videoUrl && !/^https:\/\/.+\.blob\.vercel-storage\.com\//.test(videoUrl)) {
        return res.status(400).json({ error: 'Invalid video URL.' });
      }

      const inserted = await sql`
        INSERT INTO wishes (name, message, video_url)
        VALUES (${name}, ${message}, ${videoUrl})
        RETURNING id, name, message, created_at
      `;
      return res.status(201).json({ wish: inserted[0] });
    }

    if (req.method === 'DELETE') {
      if (!isAdmin(req)) {
        return res.status(401).json({ error: 'Unauthorized.' });
      }
      const id = Number(req.query?.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'Invalid wish id.' });
      }
      const rows = await sql`
        DELETE FROM wishes WHERE id = ${id} RETURNING video_url
      `;
      if (rows[0]?.video_url && process.env.BLOB_READ_WRITE_TOKEN) {
        try { await del(rows[0].video_url); } catch { /* ignore blob cleanup error */ }
      }
      return res.status(200).json({ deleted: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('wishes API error:', err);
    return res.status(500).json({ error: 'Server error. Please try again.' });
  }
}
