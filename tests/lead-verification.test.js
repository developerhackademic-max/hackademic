'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createVerifiedLead, sendLeadCode } = require('../lib/lead-verification');

class FakeDocument {
  constructor(firestore, collection, id) {
    this.firestore = firestore;
    this.collection = collection;
    this.id = id;
    this.key = `${collection}/${id}`;
  }

  async get() {
    const data = this.firestore.documents.get(this.key);
    return { exists: data !== undefined, data: () => data };
  }

  async set(data, options = {}) {
    const current = options.merge ? this.firestore.documents.get(this.key) || {} : {};
    this.firestore.documents.set(this.key, { ...current, ...data });
  }

  async delete() {
    this.firestore.documents.delete(this.key);
  }
}

class FakeFirestore {
  constructor() {
    this.documents = new Map([['_meta/counters', { leads: 0 }]]);
  }

  collection(name) {
    return {
      doc: id => new FakeDocument(this, name, id)
    };
  }

  async runTransaction(work) {
    const writes = [];
    const transaction = {
      get: ref => ref.get(),
      set: (ref, data, options) => writes.push(() => ref.set(data, options)),
      update: (ref, data) => writes.push(async () => {
        const current = this.documents.get(ref.key);
        if (!current) throw new Error('Document does not exist');
        await ref.set({ ...current, ...data });
      }),
      create: (ref, data) => writes.push(async () => {
        if (this.documents.has(ref.key)) throw new Error('Document already exists');
        await ref.set(data);
      })
    };
    const result = await work(transaction);
    for (const write of writes) await write();
    return result;
  }
}

test('enquiries require a delivered email code and a code can create only one lead', async () => {
  const previousFetch = global.fetch;
  const secret = 'test-secret-with-more-than-thirty-two-characters';
  let sentCode = '';
  let sentFrom = '';
  let sentHtml = '';
  let sentText = '';
  let sends = 0;
  global.fetch = async (url, options) => {
    assert.equal(url, 'https://api.resend.com/emails');
    assert.match(options.headers.Authorization, /^Bearer test-resend-key$/);
    const message = JSON.parse(options.body);
    sentCode = message.text.match(/\b\d{6}\b/)[0];
    sentFrom = message.from;
    sentHtml = message.html;
    sentText = message.text;
    sends++;
    return new Response('{}', { status: 200 });
  };

  try {
    const firestore = new FakeFirestore();
    const env = {
      RESEND_API_KEY: 'test-resend-key',
      LEAD_OTP_SECRET: secret
    };
    const request = {
      headers: { 'x-forwarded-for': '192.0.2.10' },
      socket: { remoteAddress: '127.0.0.1' }
    };
    const sent = await sendLeadCode(firestore, request, {
      email: 'person@example.test', name: 'Ari <Admin> & Team'
    }, env);
    assert.equal(sends, 1);
    assert.equal(sentFrom, 'Hackademic <no-reply@hackademic.in>');
    assert.match(sent.verification_id, /^[0-9a-f]{64}$/);
    assert.match(sentHtml, /Hi Ari &lt;Admin&gt; &amp; Team, verify your email/);
    assert.match(sentHtml, new RegExp(`>${sentCode}<\\/div>`));
    assert.match(sentHtml, /assets\/hackademic-full-logo\.png/);
    assert.match(sentText, /Hi Ari <Admin> & Team/);
    assert.match(sentText, /please do not reply/i);
    assert.match(sentHtml, /Please do not reply to this message/);

    const challengeRef = firestore.collection('lead_email_verifications').doc(sent.verification_id);
    const challenge = await challengeRef.get();
    assert.equal(challenge.data().state, 'pending');
    assert.equal(JSON.stringify(challenge.data()).includes(sentCode), false);

    const lead = {
      name: 'Test Person',
      email: 'person@example.test',
      interest: 'Cyber Security',
      verification_id: sent.verification_id,
      verification_code: '000000'
    };
    await assert.rejects(createVerifiedLead(firestore, lead, env), /Incorrect verification code/);
    assert.equal((await challengeRef.get()).data().attempts, 1);

    const created = await createVerifiedLead(firestore, {
      ...lead,
      verification_code: sentCode
    }, env);
    assert.equal(created.ok, true);
    assert.equal(firestore.documents.get('leads/1').email, 'person@example.test');
    assert.equal((await challengeRef.get()).data().state, 'used');
    await assert.rejects(createVerifiedLead(firestore, {
      ...lead,
      verification_code: sentCode
    }, env), /invalid or expired/);

    await assert.rejects(
      sendLeadCode(firestore, request, { email: 'person@example.test' }, env),
      /wait a minute/
    );
    assert.equal(sends, 1);
  } finally {
    global.fetch = previousFetch;
  }
});

test('email verification fails closed when Resend is not configured', async () => {
  await assert.rejects(
    sendLeadCode(new FakeFirestore(), { headers: {} }, { email: 'person@example.test' }, {}),
    /Email verification is not configured/
  );
});
