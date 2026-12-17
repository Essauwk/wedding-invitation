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
 * Streams a private guest video stored directly in Neon Postgres (works without Vercel Blob).
 * Protected by the vault password.
 */
export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).end('Method not allowed');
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
    const mime = row.video_mime || 'video/webm';
    res.setHeader('Content-Type', mime);
    res.setHeader('Content-Length', String(buf.length));
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'private, max-age=3600');
    return res.status(200).send(buf);
  } catch (err) {
    console.error('video stream error:', err);
    return res.status(500).end('Error loading video');
  }
}
