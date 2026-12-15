const idleLimit = 30 * 60 * 1000;

export function createScreenOn() {
  let sessionInUse = false;
  let lastInput = 0;
  let lock = null;
  let requesting = false;
  let idleTimer = null;

  const idleTimeLeft = () => lastInput + idleLimit - Date.now();
  const wanted = () => sessionInUse && document.visibilityState === 'visible' && idleTimeLeft() > 0;

  function update() {
    clearTimeout(idleTimer);
    if (!wanted()) {
      release();
      return;
    }
    idleTimer = setTimeout(update, idleTimeLeft());
    if (!requesting && (!lock || lock.released)) request();
  }

  async function request() {
    requesting = true;
    try {
      lock = await navigator.wakeLock?.request('screen');
    } catch {
      lock = null;
    } finally {
      requesting = false;
    }
    if (!wanted()) release();
  }

  function release() {
    lock?.release().catch(() => {});
    lock = null;
  }

  function noteInput() {
    lastInput = Date.now();
    update();
  }

  window.addEventListener('pointerdown', noteInput, { capture: true });
  window.addEventListener('keydown', noteInput, { capture: true });
  document.addEventListener('visibilitychange', update);

  return {
    start() {
      sessionInUse = true;
      noteInput();
    },
    stop() {
      sessionInUse = false;
      update();
    },
  };
}
