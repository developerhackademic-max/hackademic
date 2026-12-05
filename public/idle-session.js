const activityEvents = ['pointerdown', 'pointermove', 'keydown', 'scroll', 'touchstart', 'input'];

export function startIdleSession(onIdle, idleMs = 60_000) {
  let timer;
  let stopped = false;
  let lastActivity = Date.now();
  let lastScheduled = lastActivity;

  const stop = () => {
    if (stopped) return;
    stopped = true;
    window.clearTimeout(timer);
    for (const eventName of activityEvents) {
      window.removeEventListener(eventName, recordActivity);
    }
    document.removeEventListener('visibilitychange', checkVisibility);
  };

  const expire = () => {
    if (stopped) return;
    const remaining = idleMs - (Date.now() - lastActivity);
    if (remaining > 0) {
      schedule(remaining);
      return;
    }
    stop();
    onIdle();
  };

  const schedule = delay => {
    window.clearTimeout(timer);
    timer = window.setTimeout(expire, delay);
    lastScheduled = Date.now();
  };

  const recordActivity = () => {
    if (stopped) return;
    lastActivity = Date.now();
    if (lastActivity - lastScheduled >= 1000) {
      schedule(idleMs);
    }
  };

  const checkVisibility = () => {
    if (stopped || document.visibilityState !== 'visible') return;
    const remaining = idleMs - (Date.now() - lastActivity);
    if (remaining <= 0) expire();
    else schedule(remaining);
  };

  for (const eventName of activityEvents) {
    window.addEventListener(eventName, recordActivity, { passive: true });
  }
  document.addEventListener('visibilitychange', checkVisibility);
  schedule(idleMs);

  return stop;
}
