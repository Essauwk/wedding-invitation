import { neon } from '@neondatabase/serverless';
import crypto from 'node:crypto';

const DEFAULT_VAULT_PASS = 'AL2026';

function getSql() {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  return url ? neon(url) : null;
}

function isAuthorized(req) {
  const expected = process.env.ADMIN_PASSWORD || DEFAULT_VAULT_PASS;
  const provided = String(req.headers['x-admin-pass'] || req.query?.pass || '');
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Returns raw binary video bytes stored in Neon Postgres using res.end(Buffer)
 * (avoids JSON/text serialization issues on Vercel Node.js runtime).
 */
export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.statusCode = 405;
    return res.end('Method not allowed');
  }
  if (!isAuthorized(req)) {
    res.statusCode = 401;
    return res.end('Unauthorized');
  }

  const id = Number(req.query?.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.statusCode = 400;
    return res.end('Invalid id');
  }

  const sql = getSql();
  if (!sql) {
    res.statusCode = 503;
    return res.end('Database not configured');
  }

  try {
    const rows = await sql`
      SELECT video_data, video_mime FROM wishes WHERE id = ${id} LIMIT 1
    `;
    const row = rows[0];
    if (!row?.video_data) {
      res.statusCode = 404;
      return res.end('Video not found');
    }

    const buf = Buffer.from(row.video_data, 'base64');
    const cleanMime = String(row.video_mime || 'video/webm').split(';')[0].trim() || 'video/webm';

    res.setHeader('Content-Type', cleanMime);
    res.setHeader('Content-Length', String(buf.length));
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'private, max-age=3600');

    const range = req.headers.range;
    if (range) {
      const m = /bytes=(\d+)-(\d*)/.exec(range);
      if (m) {
        const start = Number(m[1]);
        const end = m[2] ? Math.min(Number(m[2]), buf.length - 1) : buf.length - 1;
        if (start < buf.length && start <= end) {
          const chunk = buf.subarray(start, end + 1);
          res.statusCode = 206;
          res.setHeader('Content-Range', `bytes ${start}-${end}/${buf.length}`);
          res.setHeader('Content-Length', String(chunk.length));
          return res.end(req.method === 'HEAD' ? undefined : chunk);
        }
      }
    }

    res.statusCode = 200;
    return res.end(req.method === 'HEAD' ? undefined : buf);
  } catch (err) {
    console.error('video stream error:', err);
    res.statusCode = 500;
    return res.end('Error loading video');
  }
}
