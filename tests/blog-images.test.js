'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const {
  MAX_BLOG_IMAGE_BYTES,
  parseBlogImageDataUrl,
  uploadBlogImage,
  validateBlogImageUrl
} = require('../lib/blog-images');

const onePixelPng = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jf5sAAAAASUVORK5CYII=', 'base64');

test('blog image data URLs must be valid, supported, and within the size limit', () => {
  const parsed = parseBlogImageDataUrl(`data:image/png;base64,${onePixelPng.toString('base64')}`);
  assert.equal(parsed.contentType, 'image/png');
  assert.deepEqual(parsed.buffer, onePixelPng);
  assert.equal(parsed.extension, 'png');

  assert.throws(() => parseBlogImageDataUrl('data:image/svg+xml;base64,PHN2Zz4='), {
    message: 'Choose a JPEG, PNG, or WebP image'
  });
  assert.throws(() => parseBlogImageDataUrl(`data:image/png;base64,${Buffer.alloc(MAX_BLOG_IMAGE_BYTES + 1).toString('base64')}`), {
    message: 'Image must be no larger than 2 MB'
  });
  assert.throws(() => parseBlogImageDataUrl(`data:image/png;base64,${Buffer.from('not an image').toString('base64')}`), {
    message: 'Image data does not match its file type'
  });
});

test('blog image URLs accept Firebase Storage and configured Cloudinary URLs', () => {
  assert.equal(
    validateBlogImageUrl('https://firebasestorage.googleapis.com/v0/b/example/o/blog%2Fimage.png?alt=media&token=token'),
    'https://firebasestorage.googleapis.com/v0/b/example/o/blog%2Fimage.png?alt=media&token=token'
  );
  assert.equal(
    validateBlogImageUrl('https://res.cloudinary.com/demo-cloud/image/upload/v123/blog/image.png', {
      cloudName: 'demo-cloud'
    }),
    'https://res.cloudinary.com/demo-cloud/image/upload/v123/blog/image.png'
  );
  assert.throws(() => validateBlogImageUrl('https://res.cloudinary.com/other-cloud/image/upload/image.png', {
    cloudName: 'demo-cloud'
  }), {
    message: 'Blog images must be uploaded to Firebase Storage or Cloudinary'
  });
  assert.throws(() => validateBlogImageUrl('javascript:alert(1)'), {
    message: 'Blog images must be uploaded to Firebase Storage or Cloudinary'
  });
  assert.throws(() => validateBlogImageUrl('https://example.test/image.png'), {
    message: 'Blog images must be uploaded to Firebase Storage or Cloudinary'
  });
});

test('blog uploads send signed requests to Cloudinary and return its secure URL', async () => {
  let request;
  const credentials = { cloudName: 'demo-cloud', apiKey: 'test-key', apiSecret: 'test-secret' };
  const imageUrl = await uploadBlogImage(`data:image/png;base64,${onePixelPng.toString('base64')}`, {
    ...credentials,
    fetch: async (url, options) => {
      request = { url, options };
      return {
        ok: true,
        json: async () => ({
          secure_url: 'https://res.cloudinary.com/demo-cloud/image/upload/v123/blog/test-image.png'
        })
      };
    }
  });

  assert.equal(request.url, 'https://api.cloudinary.com/v1_1/demo-cloud/image/upload');
  assert.equal(request.options.method, 'POST');
  const fields = Object.fromEntries(request.options.body.entries());
  assert.equal(fields.api_key, credentials.apiKey);
  assert.equal(fields.folder, 'blog');
  assert.match(fields.public_id, /^[0-9a-f-]{36}$/);
  assert.match(fields.file, /^data:image\/png;base64,/);
  const params = { folder: fields.folder, public_id: fields.public_id, timestamp: fields.timestamp };
  const expectedSignature = crypto.createHash('sha1')
    .update(`${Object.keys(params).sort().map(key => `${key}=${params[key]}`).join('&')}${credentials.apiSecret}`)
    .digest('hex');
  assert.equal(fields.signature, expectedSignature);
  assert.equal(imageUrl, 'https://res.cloudinary.com/demo-cloud/image/upload/v123/blog/test-image.png');
});

test('blog uploads report missing Cloudinary credentials', async () => {
  await assert.rejects(uploadBlogImage(`data:image/png;base64,${onePixelPng.toString('base64')}`, {
    cloudName: '',
    apiKey: '',
    apiSecret: ''
  }), {
    status: 503,
    message: 'Blog image uploads are not configured. Set the Cloudinary environment variables.'
  });
});
