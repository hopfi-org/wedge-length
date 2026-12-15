import { button } from './dom.js';

export function createInstall() {
  let signal = null;
  let openedSignal = null;
  let shownButton = null;

  function updateButton() {
    if (!shownButton) return;
    shownButton.hidden = !signal;
    shownButton.disabled = signal === openedSignal;
  }

  function hold(newSignal) {
    signal = newSignal;
    updateButton();
  }

  async function openDialog() {
    const opened = signal;
    openedSignal = opened;
    updateButton();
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
      shownButton = button(texts.installApp, openDialog, { className: 'wide secondary' });
      updateButton();
      return shownButton;
    },
  };
}
