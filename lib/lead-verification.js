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
    from: env.LEAD_OTP_FROM || 'Hackademic <no-reply@hackademic.in>'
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

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);
}

function verificationEmailHtml(name, code) {
  const expiryMinutes = Math.ceil(CODE_TTL_MS / 60_000);
  const safeName = escapeHtml(name || 'there');
  const safeCode = escapeHtml(code);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>Your HACKADEMIC verification code</title>
<style>
  body{margin:0!important;padding:0!important;background:#f7f6fb}
  a{text-decoration:none}
  @media only screen and (max-width:520px){
    .wrap{width:100%!important}
    .px{padding-left:22px!important;padding-right:22px!important}
    .otp{font-size:32px!important;letter-spacing:8px!important}
  }
</style>
</head>
<body style="margin:0;padding:0;background:#f7f6fb;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#f7f6fb;font-size:1px;">
  ${safeCode} is your HACKADEMIC verification code. Valid for ${expiryMinutes} minutes.
</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f7f6fb">
  <tr><td align="center" style="padding:32px 12px;">
    <table role="presentation" class="wrap" width="480" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:480px;background:#ffffff;border-radius:18px;overflow:hidden;border:1px solid #e6e4f0;">
      <tr>
        <td align="center" bgcolor="#0a1a33" style="background:#0a1a33;padding:22px 24px;border-bottom:4px solid #1189e0;">
          <a href="https://www.hackademic.in" target="_blank">
            <img src="https://www.hackademic.in/assets/hackademic-full-logo.png" alt="HACKADEMIC" height="34" style="display:inline-block;height:34px;width:auto;background:#ffffff;border-radius:8px;padding:6px 10px;font-family:Arial,sans-serif;font-size:15px;font-weight:bold;color:#0a1a33;">
          </a>
        </td>
      </tr>
      <tr>
        <td align="center" class="px" style="padding:36px 40px 14px;font-family:Arial,Helvetica,sans-serif;">
          <p style="margin:0 0 6px;font-size:20px;font-weight:bold;color:#14122e;">Hi ${safeName}, verify your email</p>
          <p style="margin:0 0 26px;font-size:15px;line-height:1.6;color:#64748b;">Use this code to submit your enquiry.</p>
          <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" width="100%">
            <tr><td align="center" bgcolor="#ecebfa" style="background:#ecebfa;border:2px dashed #2f2a85;border-radius:14px;padding:20px 10px;">
              <div class="otp" style="font-family:'Courier New',Courier,monospace;font-size:40px;line-height:1;font-weight:bold;letter-spacing:12px;color:#2f2a85;padding-left:12px;">${safeCode}</div>
            </td></tr>
          </table>
          <p style="margin:20px 0 0;font-size:14px;color:#475569;">Expires in <strong style="color:#1189e0;">${expiryMinutes} minutes</strong>. Never share this code with anyone.</p>
        </td>
      </tr>
      <tr>
        <td align="center" class="px" style="padding:22px 40px 30px;font-family:Arial,Helvetica,sans-serif;">
          <p style="margin:0;padding-top:18px;border-top:1px solid #e6e4f0;font-size:12.5px;line-height:1.7;color:#94a3b8;">
            This is an automated email. Please do not reply to this message.<br>
            Didn't request this? Just ignore this email.<br>
            HACKADEMIC Private Limited, C-64, Nehru Colony, Dehradun<br>
            <a href="mailto:info@hackademic.in" style="color:#1189e0;">info@hackademic.in</a> &nbsp;|&nbsp; <a href="tel:+916396111576" style="color:#1189e0;">+91 6396111576</a>
          </p>
        </td>
      </tr>
    </table>
  </td></tr>
</table>
</body>
</html>`;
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
  const name = String(body.name ?? '').trim().slice(0, 100);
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
        text: `Hi ${name || 'there'}, your Hackademic enquiry verification code is ${code}. It expires in 10 minutes. Never share this code with anyone. This is an automated email; please do not reply.`,
        html: verificationEmailHtml(name, code)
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
