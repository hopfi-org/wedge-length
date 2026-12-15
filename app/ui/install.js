import { button } from './dom.js';

export function createInstall() {
  let signal = null;
  let shownButton = null;

  function hold(newSignal) {
    signal = newSignal;
    if (!shownButton) return;
    shownButton.hidden = !signal;
    shownButton.disabled = false;
  }

  async function openDialog() {
    const opened = signal;
    shownButton.disabled = true;
    try {
      await opened.prompt();
      await opened.userChoice;
    } finally {
      // The browser may already have sent a new signal while this one was being answered.
      if (signal === opened) hold(null);
    }
  }

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    hold(event);
  });
  window.addEventListener('appinstalled', () => hold(null));

  return {
    button(texts) {
      shownButton = button(texts.installApp, openDialog, { className: 'wide secondary', hidden: !signal });
      return shownButton;
    },
  };
}
