'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const api = require('../api/[...path].js');
const employeeLoginApi = require('../api/employee/login.js');
const leadOtpApi = require('../api/leads/otp.js');
const page = require('../api/page.js');
const routeHtmlThroughSeo = require('../proxy');

test('employee login has an explicit serverless API route', () => {
  assert.equal(employeeLoginApi, api);
});

test('lead OTP has an explicit serverless API route', () => {
  assert.equal(leadOtpApi, api);
});

test('cyber security course keyword appears only in homepage and courses footers', () => {
  const publicDir = path.join(__dirname, '..', 'public');
  const targetPages = new Set(['index.html', 'courses.html']);
  const keyword = 'best cyber security course in Dehradun';

  for (const filename of fs.readdirSync(publicDir).filter(name => name.endsWith('.html'))) {
    const html = fs.readFileSync(path.join(publicDir, filename), 'utf8');
    const footer = html.match(/<p class="site-footer__description">([\s\S]*?)<\/p>/);
    if (!footer) continue;

    assert.equal(
      footer[1].includes(keyword),
      targetPages.has(filename),
      `${filename} footer keyword placement`
    );
  }
});

test('public lead forms load mandatory email verification', () => {
  const publicDir = path.join(__dirname, '..', 'public');
  const formPages = [
    'index.html', 'services.html', 'courses.html', 'contact.html', 'enroll.html',
    'course-ccna.html', 'course-cyber-security.html', 'course-graphic-design.html',
    'course-threat-intelligence.html', 'course-web-development.html', 'quotation.html'
  ];

  for (const filename of formPages) {
    const html = fs.readFileSync(path.join(publicDir, filename), 'utf8');
    assert.match(html, /data-lead-verification/, `${filename} marks its lead form`);
    assert.match(html, /src="\/lead-verification\.js"/, `${filename} loads email verification`);
    assert.doesNotMatch(html, /fetch\s*\(\s*['"]\/api\/(?:leads|quotations)/, `${filename} uses the shared lead handler`);
  }
  const quotationScript = fs.readFileSync(path.join(publicDir, 'quotation.js'), 'utf8');
  assert.doesNotMatch(quotationScript, /fetch\s*\(\s*['"]\/api\/quotations/, 'quotation form uses shared verification');
});

test('legacy About URL redirects to the canonical page', () => {
  const config = JSON.parse(fs.readFileSync(require.resolve('../vercel.json'), 'utf8'));
  assert.ok(config.redirects.some(redirect =>
    redirect.source === '/about' &&
    redirect.destination === '/about.html' &&
    redirect.permanent === true
  ));
});

test('legacy course application URLs redirect to the courses page', () => {
  const config = JSON.parse(fs.readFileSync(require.resolve('../vercel.json'), 'utf8'));
  assert.ok(config.redirects.some(redirect =>
    redirect.source === '/apply/:course' &&
    redirect.destination === '/courses.html' &&
    redirect.permanent === true
  ));
});

test('employee subdomain root rewrites to the employee workspace', () => {
  const response = routeHtmlThroughSeo(new Request('https://emp.hackademic.in/'));
  assert.equal(
    response.headers.get('x-middleware-rewrite'),
    'https://emp.hackademic.in/api/page?path=employee.html'
  );
});

test('public site footers link to employee sign-in', () => {
  const publicDir = path.join(__dirname, '..', 'public');
  for (const filename of fs.readdirSync(publicDir).filter(name => name.endsWith('.html'))) {
    const html = fs.readFileSync(path.join(publicDir, filename), 'utf8');
    if (html.includes('>Manager Panel</a>')) {
      assert.match(html, /href="\/portal\.html\?workspace=manager">Manager Panel<\/a>/, `${filename} manager workspace link`);
      assert.match(html, /href="\/employee\.html">Employee Login<\/a>/, `${filename} employee footer link`);
    }
    if (html.includes('>Admin Login</a>')) {
      assert.match(html, /href="\/portal\.html\?workspace=admin">Admin Login<\/a>/, `${filename} admin workspace link`);
    }
  }
});

test('admin, manager, and employee pages block inline scripts with a strict CSP policy', () => {
  const publicDir = path.join(__dirname, '..', 'public');
  for (const filename of ['portal.html', 'employee.html']) {
    const html = fs.readFileSync(path.join(publicDir, filename), 'utf8');
    const policy = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/);
    assert.ok(policy, `${filename} declares a panel-specific CSP`);
    assert.match(policy[1], /script-src 'self'/);
    assert.doesNotMatch(policy[1], /unsafe-inline/);
    assert.match(policy[1], /object-src 'none'/);
  }
});

function responseRecorder() {
  return {
    statusCode: null,
    headers: null,
    body: '',
    writeHead(statusCode, headers) {
      this.statusCode = statusCode;
      this.headers = headers;
    },
    end(body = '') {
      this.body = body;
    }
  };
}

test('health and static pages work without Firebase Admin credentials', async () => {
  const keys = [
    'FIREBASE_PROJECT_ID',
    'GCLOUD_PROJECT',
    'FIREBASE_WEB_API_KEY',
    'FIREBASE_AUTH_DOMAIN',
    'FIREBASE_WEB_APP_ID',
    'FIREBASE_AUTH_EMULATOR_HOST',
    'FIREBASE_SERVICE_ACCOUNT_JSON'
  ];
  const previous = Object.fromEntries(keys.map(key => [key, process.env[key]]));
  for (const key of keys) delete process.env[key];

  try {
    const health = responseRecorder();
    await api({ method: 'GET', url: '/api/health', headers: {} }, health);
    assert.equal(health.statusCode, 200);
    assert.deepEqual(JSON.parse(health.body), { ok: true });

    const authConfig = responseRecorder();
    await api({ method: 'GET', url: '/api/auth/config', headers: {} }, authConfig);
    assert.equal(authConfig.statusCode, 503);
    assert.deepEqual(JSON.parse(authConfig.body), {
      error: 'Firebase client authentication is not configured'
    });

    process.env.FIREBASE_PROJECT_ID = 'hackademic-website';
    const html = responseRecorder();
    await page({ method: 'GET', url: '/api/page?path=index.html' }, html);
    assert.equal(html.statusCode, 200);
    assert.match(html.body, /<html/i);
    assert.match(html.body, /<meta property="og:site_name" content="HACKADEMIC \| Learn \. Build \. Innovate \. Grow">/);
    assert.match(html.body, /"@type":"WebSite","name":"HACKADEMIC \| Learn \. Build \. Innovate \. Grow","alternateName":"HACKADEMIC"/);

    const portal = responseRecorder();
    await page({ method: 'GET', url: '/api/page?path=portal.html' }, portal);
    assert.equal(portal.statusCode, 200);
    assert.match(portal.body, /id="loginForm"/);
    assert.doesNotMatch(portal.body, /showPasswordReset|passwordResetForm|Forgot your password|Send reset instructions|Use password reset/i);

    process.env.FIREBASE_SERVICE_ACCOUNT_JSON = '{invalid';
    const htmlWithInvalidCredentials = responseRecorder();
    await page({ method: 'GET', url: '/api/page?path=index.html' }, htmlWithInvalidCredentials);
    assert.equal(htmlWithInvalidCredentials.statusCode, 200);
    assert.match(htmlWithInvalidCredentials.body, /<html/i);
  } finally {
    for (const key of keys) {
      if (previous[key] === undefined) delete process.env[key];
      else process.env[key] = previous[key];
    }
  }
});
