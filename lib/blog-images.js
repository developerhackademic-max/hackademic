'use strict';

const crypto = require('node:crypto');
const { getStorage } = require('firebase-admin/storage');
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

function validateBlogImageUrl(value) {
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
  if (!isEmulatorUrl && (parsed.protocol !== 'https:' || parsed.hostname !== 'firebasestorage.googleapis.com')) {
    throw new HttpError(400, 'Blog images must be uploaded to Firebase Storage');
  }
  return parsed.toString();
}

async function uploadBlogImage(app, imageData, options = {}) {
  const projectId = process.env.FIREBASE_PROJECT_ID || process.env.GCLOUD_PROJECT || '';
  const bucketName = options.bucketName || process.env.FIREBASE_STORAGE_BUCKET
    || (projectId.startsWith('demo-') ? `${projectId}.firebasestorage.app` : '');
  if (!bucketName) {
    throw new HttpError(503, 'Blog image uploads are not configured. Set FIREBASE_STORAGE_BUCKET.');
  }

  const image = parseBlogImageDataUrl(imageData);
  const objectName = `blog/${crypto.randomUUID()}.${image.extension}`;
  const downloadToken = crypto.randomUUID();
  const emulatorHost = options.emulatorHost || storageEmulatorHost();
  if (!options.bucket && emulatorHost && !process.env.STORAGE_EMULATOR_HOST) {
    process.env.STORAGE_EMULATOR_HOST = emulatorHost;
  }
  const bucket = options.bucket || getStorage(app).bucket(bucketName);
  await bucket.file(objectName).save(image.buffer, {
    resumable: false,
    metadata: {
      contentType: image.contentType,
      cacheControl: 'public, max-age=31536000, immutable',
      metadata: { firebaseStorageDownloadTokens: downloadToken }
    }
  });

  const origin = emulatorHost
    ? `http://${emulatorHost}`
    : 'https://firebasestorage.googleapis.com';
  return `${origin}/v0/b/${encodeURIComponent(bucketName)}/o/${encodeURIComponent(objectName)}?alt=media&token=${downloadToken}`;
}

module.exports = {
  MAX_BLOG_IMAGE_BYTES,
  parseBlogImageDataUrl,
  uploadBlogImage,
  validateBlogImageUrl
};
