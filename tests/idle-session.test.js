'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');

test('idle timeout resets on activity and expires after a full quiet interval', async t => {
  const originalDate = global.Date;
  const originalWindow = global.window;
  const originalDocument = global.document;
  let now = 1000;
  let nextTimerId = 0;
  const timers = new Map();
  const windowListeners = new Map();
  const documentListeners = new Map();

  class TestDate extends originalDate {
    static now() { return now; }
  }
  global.Date = TestDate;
  global.window = {
    addEventListener(name, listener) { windowListeners.set(name, listener); },
    removeEventListener(name) { windowListeners.delete(name); },
    setTimeout(callback, delay) {
      const id = ++nextTimerId;
      timers.set(id, { callback, due: now + delay });
      return id;
    },
    clearTimeout(id) { timers.delete(id); }
  };
  global.document = {
    visibilityState: 'visible',
    addEventListener(name, listener) { documentListeners.set(name, listener); },
    removeEventListener(name) { documentListeners.delete(name); }
  };
  t.after(() => {
    global.Date = originalDate;
    if (originalWindow === undefined) delete global.window;
    else global.window = originalWindow;
    if (originalDocument === undefined) delete global.document;
    else global.document = originalDocument;
  });

  const source = await fs.readFile(path.join(__dirname, '..', 'public', 'idle-session.js'), 'utf8');
  const { startIdleSession } = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
  let expired = 0;
  startIdleSession(() => { expired += 1; }, 100);

  now += 40;
  windowListeners.get('keydown')();

  function advanceTo(time) {
    while (true) {
      const dueTimer = [...timers.entries()].find(([, timer]) => timer.due <= time);
      if (!dueTimer) break;
      timers.delete(dueTimer[0]);
      now = dueTimer[1].due;
      dueTimer[1].callback();
    }
    now = time;
  }

  advanceTo(1100);
  assert.equal(expired, 0);
  advanceTo(1139);
  assert.equal(expired, 0);
  advanceTo(1140);
  assert.equal(expired, 1);
  assert.equal(windowListeners.size, 0);
  assert.equal(documentListeners.size, 0);
});
