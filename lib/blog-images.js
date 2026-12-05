'use strict';

const crypto = require('node:crypto');
const { HttpError } = require('./firebase-runtime');

const MAX_BLOG_IMAGE_BYTES = 2 * 1024 * 1024;
const IMAGE_TYPES = {
  'image/jpeg': {
    extension: 'jpg',
    matches: buffer => buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff
  },
  'image/png': {
    extension: 'png',
    matches: buffer => buffer.length >= 8
      && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  },
  'image/webp': {
    extension: 'webp',
    matches: buffer => buffer.length >= 12
      && buffer.toString('ascii', 0, 4) === 'RIFF'
      && buffer.toString('ascii', 8, 12) === 'WEBP'
  }
};

function storageEmulatorHost() {
  const projectId = process.env.FIREBASE_PROJECT_ID || process.env.GCLOUD_PROJECT || '';
  return process.env.STORAGE_EMULATOR_HOST || (projectId.startsWith('demo-') ? '127.0.0.1:9199' : '');
}

function parseBlogImageDataUrl(value) {
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(String(value || ''));
  if (!match) throw new HttpError(400, 'Choose a JPEG, PNG, or WebP image');

  const buffer = Buffer.from(match[2], 'base64');
  if (!buffer.length || buffer.length > MAX_BLOG_IMAGE_BYTES) {
    throw new HttpError(413, 'Image must be no larger than 2 MB');
  }
  if (buffer.toString('base64') !== match[2] || !IMAGE_TYPES[match[1]].matches(buffer)) {
    throw new HttpError(400, 'Image data does not match its file type');
  }
  return { buffer, contentType: match[1], extension: IMAGE_TYPES[match[1]].extension };
}

function validateBlogImageUrl(value, options = {}) {
  const imageUrl = String(value || '').trim();
  if (!imageUrl) return '';
  let parsed;
  try {
    parsed = new URL(imageUrl);
  } catch {
    throw new HttpError(400, 'Invalid blog image URL');
  }
  const emulatorHost = storageEmulatorHost();
  const emulatorUrl = emulatorHost ? new URL(`http://${emulatorHost}`) : null;
  const isEmulatorUrl = emulatorUrl
    && parsed.protocol === emulatorUrl.protocol
    && parsed.host === emulatorUrl.host;
  const cloudName = options.cloudName || process.env.CLOUDINARY_CLOUD_NAME;
  const isCloudinaryUrl = Boolean(cloudName)
    && parsed.protocol === 'https:'
    && parsed.hostname === 'res.cloudinary.com'
    && parsed.pathname.startsWith(`/${cloudName}/image/upload/`);
  const isFirebaseStorageUrl = parsed.protocol === 'https:'
    && parsed.hostname === 'firebasestorage.googleapis.com';
  if (!isEmulatorUrl && !isCloudinaryUrl && !isFirebaseStorageUrl) {
    throw new HttpError(400, 'Blog images must be uploaded to Firebase Storage or Cloudinary');
  }
  return parsed.toString();
}

async function uploadBlogImage(imageData, options = {}) {
  const cloudName = options.cloudName || process.env.CLOUDINARY_CLOUD_NAME || '';
  const apiKey = options.apiKey || process.env.CLOUDINARY_API_KEY || '';
  const apiSecret = options.apiSecret || process.env.CLOUDINARY_API_SECRET || '';
  if (!cloudName || !apiKey || !apiSecret) {
    throw new HttpError(503, 'Blog image uploads are not configured. Set the Cloudinary environment variables.');
  }
  if (!/^[a-zA-Z0-9_-]+$/.test(cloudName)) {
    throw new HttpError(503, 'CLOUDINARY_CLOUD_NAME is invalid.');
  }

  const image = parseBlogImageDataUrl(imageData);
  const parameters = {
    folder: 'blog',
    public_id: crypto.randomUUID(),
    timestamp: Math.floor(Date.now() / 1000)
  };
  const signature = crypto.createHash('sha1')
    .update(`${Object.keys(parameters).sort().map(key => `${key}=${parameters[key]}`).join('&')}${apiSecret}`)
    .digest('hex');
  const body = new FormData();
  body.append('file', `data:${image.contentType};base64,${image.buffer.toString('base64')}`);
  body.append('api_key', apiKey);
  for (const [key, value] of Object.entries(parameters)) body.append(key, String(value));
  body.append('signature', signature);

  const response = await (options.fetch || fetch)(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`,
    { method: 'POST', body }
  );
  const result = await response.json();
  if (!response.ok) {
    throw new HttpError(502, String(result?.error?.message || 'Cloudinary image upload failed').slice(0, 300));
  }
  if (typeof result?.secure_url !== 'string') {
    throw new HttpError(502, 'Cloudinary did not return an image URL');
  }
  return validateBlogImageUrl(result.secure_url, { cloudName });
}

module.exports = {
  MAX_BLOG_IMAGE_BYTES,
  parseBlogImageDataUrl,
  uploadBlogImage,
  validateBlogImageUrl
};
