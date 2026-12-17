import { neon } from '@neondatabase/serverless';
import { del } from '@vercel/blob';
import crypto from 'node:crypto';

let tableReady = false;
const DEFAULT_VAULT_PASS = 'AL2026';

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
      video_data TEXT NOT NULL DEFAULT '',
      video_mime TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  // Add columns safely if table was created earlier without them
  await sql`ALTER TABLE wishes ADD COLUMN IF NOT EXISTS video_data TEXT NOT NULL DEFAULT ''`;
  await sql`ALTER TABLE wishes ADD COLUMN IF NOT EXISTS video_mime TEXT NOT NULL DEFAULT ''`;
  // Remove the old test wish from Mahmoud once so it never shows publicly
  await sql`DELETE FROM wishes WHERE LOWER(TRIM(name)) LIKE '%mahmoud%' AND created_at < '2026-12-17T12:00:00Z'`;
  tableReady = true;
}

function getAdminPassword() {
  return process.env.ADMIN_PASSWORD || DEFAULT_VAULT_PASS;
}

function isAdmin(req) {
  const expected = getAdminPassword();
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
        if (!isAdmin(req)) {
          return res.status(401).json({ error: 'Incorrect password.' });
        }
        // Fetch a single video's base64 payload as pure JSON (100% reliable on Vercel, zero binary proxy issues)
        if (req.query?.videoId) {
          const vid = Number(req.query.videoId);
          if (!Number.isInteger(vid) || vid <= 0) return res.status(400).json({ error: 'Invalid videoId' });
          const vrows = await sql`SELECT video_data, video_mime FROM wishes WHERE id = ${vid} LIMIT 1`;
          if (!vrows[0]?.video_data) return res.status(404).json({ error: 'Video not found' });
          return res.status(200).json({
            videoData: vrows[0].video_data,
            videoMime: String(vrows[0].video_mime || 'video/webm').split(';')[0].trim() || 'video/webm',
          });
        }

        const rows = await sql`
          SELECT id, name, message, video_url, (LENGTH(video_data) > 0) AS has_db_video, created_at
          FROM wishes
          ORDER BY created_at DESC
          LIMIT 500
        `;
        const wishes = rows.map((r) => ({
          id: r.id,
          name: r.name,
          message: r.message,
          video_url: r.video_url || '',
          has_db_video: Boolean(r.has_db_video),
          created_at: r.created_at,
        }));
        return res.status(200).json({ wishes });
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
      const videoData = String(body.videoData || '').trim();
      const videoMime = String(body.videoMime || '').trim().slice(0, 60);

      if (!name) {
        return res.status(400).json({ error: 'Please enter your name.' });
      }
      if (!message && !videoUrl && !videoData) {
        return res.status(400).json({ error: 'Please write a wish or record a video.' });
      }
      if (videoUrl && !/^https:\/\/.+\.blob\.vercel-storage\.com\//.test(videoUrl)) {
        return res.status(400).json({ error: 'Invalid video URL.' });
      }
      // Guard against oversized base64 payloads (~3.6MB binary max in direct DB mode)
      if (videoData && videoData.length > 5_200_000) {
        return res.status(413).json({ error: 'Video clip is too large. Please record a shorter clip (up to 25 seconds).' });
      }

      const inserted = await sql`
        INSERT INTO wishes (name, message, video_url, video_data, video_mime)
        VALUES (${name}, ${message}, ${videoUrl}, ${videoData}, ${videoMime})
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
        try { await del(rows[0].video_url); } catch { /* ignore */ }
      }
      return res.status(200).json({ deleted: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('wishes API error:', err);
    return res.status(500).json({ error: 'Server error. Please try again.' });
  }
}
