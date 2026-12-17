import { handleUpload } from '@vercel/blob/client';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return res.status(503).json({
      error: 'Video storage not configured. Enable Vercel Blob Storage in your Vercel project.',
    });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const jsonResponse = await handleUpload({
      body,
      request: req,
      onBeforeGenerateToken: async () => ({
        allowedContentTypes: [
          'video/mp4',
          'video/webm',
          'video/quicktime',
          'video/x-m4v',
          'video/ogg',
          'video/3gpp',
        ],
        maximumSizeInBytes: 60 * 1024 * 1024, // 60 MB max per wedding video wish
        addRandomSuffix: true,
      }),
      onUploadCompleted: async () => {
        // Video URL is saved into Neon Postgres by POST /api/wishes right after upload
      },
    });
    return res.status(200).json(jsonResponse);
  } catch (error) {
    console.error('upload-video error:', error);
    return res.status(400).json({ error: error?.message || 'Upload failed' });
  }
}
