'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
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

test('blog image URLs accept Firebase Storage URLs and reject unsafe origins', () => {
  assert.equal(
    validateBlogImageUrl('https://firebasestorage.googleapis.com/v0/b/example/o/blog%2Fimage.png?alt=media&token=token'),
    'https://firebasestorage.googleapis.com/v0/b/example/o/blog%2Fimage.png?alt=media&token=token'
  );
  assert.throws(() => validateBlogImageUrl('javascript:alert(1)'), {
    message: 'Blog images must be uploaded to Firebase Storage'
  });
  assert.throws(() => validateBlogImageUrl('https://example.test/image.png'), {
    message: 'Blog images must be uploaded to Firebase Storage'
  });
});

test('blog uploads use generated Storage objects and private download tokens', async () => {
  let saved;
  const bucket = {
    file(name) {
      return {
        async save(buffer, options) {
          saved = { name, buffer, options };
        }
      };
    }
  };
  const imageUrl = await uploadBlogImage(null, `data:image/png;base64,${onePixelPng.toString('base64')}`, {
    bucketName: 'example.appspot.com',
    bucket
  });

  assert.match(saved.name, /^blog\/[0-9a-f-]+\.png$/);
  assert.deepEqual(saved.buffer, onePixelPng);
  assert.equal(saved.options.resumable, false);
  assert.equal(saved.options.metadata.contentType, 'image/png');
  assert.match(saved.options.metadata.metadata.firebaseStorageDownloadTokens, /^[0-9a-f-]{36}$/);
  assert.match(imageUrl, /^https:\/\/firebasestorage\.googleapis\.com\/v0\/b\/example\.appspot\.com\/o\/blog%2F.+\?alt=media&token=/);
});
