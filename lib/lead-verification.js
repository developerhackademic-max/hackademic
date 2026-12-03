'use strict';

const crypto = require('node:crypto');
const net = require('node:net');
const { HttpError } = require('./firebase-runtime');
const { allocateId } = require('./firestore-store');

const CODE_TTL_MS = 10 * 60 * 1000;
const EMAIL_COOLDOWN_MS = 60 * 1000;
const EMAIL_WINDOW_MS = 24 * 60 * 60 * 1000;
const IP_WINDOW_MS = 60 * 60 * 1000;
const MAX_EMAIL_SENDS = 5;
const MAX_IP_SENDS = 10;
const MAX_CODE_ATTEMPTS = 5;

function config(env) {
  const apiKey = env.RESEND_API_KEY;
  const secret = env.LEAD_OTP_SECRET;
  if (!apiKey || !secret || secret.length < 32) {
    throw new HttpError(503, 'Email verification is not configured. Please try again later.');
  }
  return {
    apiKey,
    secret,
    from: env.LEAD_OTP_FROM || 'Hackademic <info@hackademic.in>'
  };
}

function fingerprint(secret, value) {
  return crypto.createHmac('sha256', secret).update(value).digest('hex');
}

function matchesHex(left, right) {
  if (typeof left !== 'string' || typeof right !== 'string' || left.length !== right.length) return false;
  return crypto.timingSafeEqual(Buffer.from(left, 'hex'), Buffer.from(right, 'hex'));
}

function normalizedEmail(value) {
  const email = String(value ?? '').trim().toLowerCase();
  if (email.length > 254 || !/^\S+@\S+\.\S+$/.test(email)) throw new HttpError(400, 'Invalid email');
  return email;
}

function clientIp(request) {
  const forwarded = String(request.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const candidate = forwarded || request.socket?.remoteAddress || '';
  return net.isIP(candidate) ? candidate : '';
}

function updateLimit(record, now, windowMs, maxCount) {
  const windowStartedAt = Number(record.window_started_at);
  const reset = !Number.isFinite(windowStartedAt) || now - windowStartedAt >= windowMs;
  const count = reset ? 0 : Number(record.send_count || 0);
  if (count >= maxCount) return null;
  return {
    window_started_at: reset ? now : windowStartedAt,
    send_count: count + 1,
    last_sent_at: now
  };
}

async function reserveSend(firestore, refs, now) {
  return firestore.runTransaction(async transaction => {
    const snapshots = await Promise.all(refs.map(ref => transaction.get(ref)));
    const emailRecord = snapshots[0].exists ? snapshots[0].data() : {};
    if (now - Number(emailRecord.last_sent_at || 0) < EMAIL_COOLDOWN_MS) {
      return { limited: 'Please wait a minute before requesting another code.' };
    }
    const emailUpdate = updateLimit(emailRecord, now, EMAIL_WINDOW_MS, MAX_EMAIL_SENDS);
    if (!emailUpdate) return { limited: 'Too many verification codes requested. Try again tomorrow.' };
    const ipUpdate = refs[1] && updateLimit(
      snapshots[1].exists ? snapshots[1].data() : {}, now, IP_WINDOW_MS, MAX_IP_SENDS
    );
    if (refs[1] && !ipUpdate) return { limited: 'Too many verification requests. Please try again later.' };

    transaction.set(refs[0], emailUpdate);
    if (refs[1]) transaction.set(refs[1], ipUpdate);
    return { limited: null };
  });
}

async function sendLeadCode(firestore, request, body, env = process.env) {
  const settings = config(env);
  const email = normalizedEmail(body.email);
  const emailHash = fingerprint(settings.secret, `email:${email}`);
  const verificationId = fingerprint(settings.secret, `verification:${email}`);
  const code = String(crypto.randomInt(100000, 1000000));
  const now = Date.now();
  const challengeRef = firestore.collection('lead_email_verifications').doc(verificationId);
  const rateLimits = firestore.collection('lead_otp_rate_limits');
  const refs = [
    rateLimits.doc(fingerprint(settings.secret, `rate:email:${email}`))
  ];
  const ip = clientIp(request);
  if (ip) refs.push(rateLimits.doc(fingerprint(settings.secret, `rate:ip:${ip}`)));

  const limit = await reserveSend(firestore, refs, now);
  if (limit.limited) throw new HttpError(429, limit.limited);

  await challengeRef.set({
    email_hash: emailHash,
    code_hash: fingerprint(settings.secret, `code:${verificationId}:${code}`),
    state: 'pending',
    attempts: 0,
    expires_at: now + CODE_TTL_MS,
    created_at: new Date(now).toISOString()
  });

  let response;
  try {
    response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${settings.apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: settings.from,
        to: [email],
        subject: 'Verify your email for your Hackademic enquiry',
        text: `Your Hackademic enquiry verification code is ${code}. It expires in 10 minutes.`
      })
    });
  } catch {
    await challengeRef.set({ state: 'send_failed', code_hash: null }, { merge: true });
    throw new HttpError(502, 'Unable to send the verification email. Please try again later.');
  }
  if (!response.ok) {
    await challengeRef.set({ state: 'send_failed', code_hash: null }, { merge: true });
    console.error(`Resend rejected an enquiry verification email with status ${response.status}.`);
    throw new HttpError(502, 'Unable to send the verification email. Please try again later.');
  }

  return { ok: true, verification_id: verificationId, message: 'A verification code was sent to your email.' };
}

function leadRecord(body, email, source) {
  const name = String(body.name ?? '').trim().slice(0, 100);
  const interest = String(body.interest ?? '').trim().slice(0, 120);
  if (!name) throw new HttpError(400, 'Name is required');
  if (!interest) throw new HttpError(400, 'Interest is required');
  return {
    name,
    email,
    phone: String(body.phone ?? '').trim().slice(0, 30),
    interest,
    message: String(body.message ?? '').trim().slice(0, 1500),
    status: 'new',
    source,
    created_at: new Date().toISOString()
  };
}

async function incrementFailedAttempt(firestore, challengeRef, verificationId, emailHash, settings, code) {
  return firestore.runTransaction(async transaction => {
    const snapshot = await transaction.get(challengeRef);
    if (!snapshot.exists) return { error: 'Verification code is invalid or expired.' };
    const challenge = snapshot.data();
    if (challenge.state !== 'pending' || challenge.email_hash !== emailHash
      || Number(challenge.expires_at) <= Date.now()) {
      return { error: 'Verification code is invalid or expired.' };
    }
    const expected = fingerprint(settings.secret, `code:${verificationId}:${code}`);
    if (matchesHex(challenge.code_hash, expected)) return { valid: true };

    const attempts = Number(challenge.attempts || 0) + 1;
    transaction.set(challengeRef, {
      attempts,
      ...(attempts >= MAX_CODE_ATTEMPTS ? { state: 'locked', code_hash: null } : {})
    }, { merge: true });
    return {
      error: attempts >= MAX_CODE_ATTEMPTS
        ? 'Too many incorrect codes. Request a new verification code.'
        : 'Incorrect verification code.'
    };
  });
}

async function createVerifiedLead(firestore, body, env = process.env, source = 'website') {
  const settings = config(env);
  const email = normalizedEmail(body.email);
  const record = leadRecord(body, email, source);
  const verificationId = String(body.verification_id || '');
  const code = String(body.verification_code || '').trim();
  if (!/^[0-9a-f]{64}$/.test(verificationId) || !/^\d{6}$/.test(code)) {
    throw new HttpError(400, 'Enter the six-digit email verification code.');
  }

  const emailHash = fingerprint(settings.secret, `email:${email}`);
  const expectedId = fingerprint(settings.secret, `verification:${email}`);
  if (!matchesHex(verificationId, expectedId)) {
    throw new HttpError(400, 'Verification code is invalid or expired.');
  }
  const challengeRef = firestore.collection('lead_email_verifications').doc(verificationId);
  const attempt = await incrementFailedAttempt(
    firestore, challengeRef, verificationId, emailHash, settings, code
  );
  if (attempt.error) throw new HttpError(400, attempt.error);

  const leadId = await allocateId(firestore, 'leads');
  const leadRef = firestore.collection('leads').doc(String(leadId));
  const result = await firestore.runTransaction(async transaction => {
    const snapshot = await transaction.get(challengeRef);
    if (!snapshot.exists) return { error: 'Verification code is invalid or expired.' };
    const challenge = snapshot.data();
    const expectedCode = fingerprint(settings.secret, `code:${verificationId}:${code}`);
    if (challenge.state !== 'pending' || challenge.email_hash !== emailHash
      || Number(challenge.expires_at) <= Date.now()
      || Number(challenge.attempts || 0) >= MAX_CODE_ATTEMPTS
      || !matchesHex(challenge.code_hash, expectedCode)) {
      return { error: 'Verification code is invalid or expired.' };
    }
    transaction.create(leadRef, { ...record, id: leadId });
    transaction.set(challengeRef, {
      state: 'used',
      code_hash: null,
      used_at: new Date().toISOString()
    }, { merge: true });
    return { error: null };
  });
  if (result.error) throw new HttpError(400, result.error);
  return { ok: true, message: 'Email verified. Your enquiry has been received.' };
}

module.exports = { createVerifiedLead, sendLeadCode };
