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
 * Streams a private guest video stored in Neon Postgres with full HTTP Range (206) support
 * so Chrome, Safari, and iOS <video> players load and scrub smoothly.
 */
export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return res.status(405).end('Method not allowed');
  if (!isAuthorized(req)) return res.status(401).end('Unauthorized');

  const id = Number(req.query?.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).end('Invalid id');

  const sql = getSql();
  if (!sql) return res.status(503).end('Database not configured');

  try {
    const rows = await sql`
      SELECT video_data, video_mime FROM wishes WHERE id = ${id} LIMIT 1
    `;
    const row = rows[0];
    if (!row?.video_data) return res.status(404).end('Video not found');

    const buf = Buffer.from(row.video_data, 'base64');
    const total = buf.length;
    // Strip any ";codecs=..." suffix so Safari/Chrome accept the HTTP Content-Type cleanly
    const cleanMime = String(row.video_mime || 'video/webm').split(';')[0].trim() || 'video/webm';

    res.setHeader('Content-Type', cleanMime);
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'private, max-age=3600');

    const range = req.headers.range;
    if (range) {
      const m = /bytes=(\d+)-(\d*)/.exec(range);
      if (m) {
        const start = Number(m[1]);
        const end = m[2] ? Math.min(Number(m[2]), total - 1) : total - 1;
        if (start >= total || start > end) {
          res.setHeader('Content-Range', `bytes */${total}`);
          return res.status(416).end();
        }
        const chunk = buf.subarray(start, end + 1);
        res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
        res.setHeader('Content-Length', String(chunk.length));
        if (req.method === 'HEAD') return res.status(206).end();
        return res.status(206).send(chunk);
      }
    }

    res.setHeader('Content-Length', String(total));
    if (req.method === 'HEAD') return res.status(200).end();
    return res.status(200).send(buf);
  } catch (err) {
    console.error('video stream error:', err);
    return res.status(500).end('Error loading video');
  }
}
