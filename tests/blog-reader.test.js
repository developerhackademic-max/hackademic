'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const api = require('../api/[...path].js');
const blogPostApi = require('../api/blog/[slug].js');
const page = require('../api/page.js');

test('public blog post details have an explicit serverless API route', () => {
  assert.equal(blogPostApi, api);
});

test('public blog links lead to the dedicated article reader', () => {
  const publicDir = path.join(__dirname, '..', 'public');
  const blogScript = fs.readFileSync(path.join(publicDir, 'blog.js'), 'utf8');
  const adminScript = fs.readFileSync(path.join(publicDir, 'portal.js'), 'utf8');
  const articlePage = fs.readFileSync(path.join(publicDir, 'blog-post.html'), 'utf8');
  const articleScript = fs.readFileSync(path.join(publicDir, 'blog-post.js'), 'utf8');

  assert.match(blogScript, /\/blog-post\.html\?slug=/);
  assert.match(adminScript, /\/blog-post\.html\?slug=/);
  assert.match(articlePage, /id="articleTitle"/);
  assert.match(articlePage, /src="\/blog-post\.js"/);
  assert.match(articlePage, /class="site-footer"/);
  assert.match(articlePage, /property="og:title"/);
  assert.match(articlePage, /property="og:description"/);
  assert.match(articlePage, /property="og:image"/);
  assert.match(articleScript, /post\.content/);
});

test('dedicated blog article page is served by the public HTML route', async () => {
  const keys = ['FIREBASE_PROJECT_ID', 'GCLOUD_PROJECT', 'FIREBASE_SERVICE_ACCOUNT_JSON'];
  const previous = Object.fromEntries(keys.map(key => [key, process.env[key]]));
  for (const key of keys) delete process.env[key];

  const response = {
    statusCode: null,
    body: '',
    writeHead(statusCode) {
      this.statusCode = statusCode;
    },
    end(body = '') {
      this.body = body;
    }
  };

  try {
    await page({ method: 'GET', url: '/api/page?path=blog-post.html' }, response);
    assert.equal(response.statusCode, 200);
    assert.match(response.body, /id="articleTitle"/);
  } finally {
    for (const key of keys) {
      if (previous[key] === undefined) delete process.env[key];
      else process.env[key] = previous[key];
    }
  }
});
