'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

test('public course API does not expose course prices', async () => {
  const runtimePath = require.resolve('../lib/firebase-runtime');
  const storePath = require.resolve('../lib/firestore-store');
  const apiPath = require.resolve('../lib/api-handler');
  const runtime = require(runtimePath);
  const store = require(storePath);
  const originalFirebase = runtime.firebase;
  const originalList = store.list;

  runtime.firebase = () => ({ app: {}, auth: {}, firestore: {} });
  store.list = async (_firestore, collection) => {
    assert.equal(collection, 'courses');
    return [{
      id: 21,
      slug: 'ethical-hacking',
      title: 'Ethical Hacking',
      category: 'Cybersecurity',
      description: 'Practical training',
      level: 'Beginner',
      duration: '8 weeks',
      price: 4999,
      icon: '◎',
      featured: 0,
      published: 1
    }];
  };
  delete require.cache[apiPath];

  try {
    const handler = require(apiPath);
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

    await handler({ method: 'GET', url: '/api/courses' }, response);

    assert.equal(response.statusCode, 200);
    assert.deepEqual(JSON.parse(response.body).items, [{
      id: 21,
      slug: 'ethical-hacking',
      title: 'Ethical Hacking',
      category: 'Cybersecurity',
      description: 'Practical training',
      level: 'Beginner',
      duration: '8 weeks',
      icon: '◎',
      featured: 0
    }]);
  } finally {
    runtime.firebase = originalFirebase;
    store.list = originalList;
    delete require.cache[apiPath];
  }
});
