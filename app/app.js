import { createPracticeLog } from './core/practice-log.js';
import { textsFor } from './i18n/texts.js';
import { createIndexedDbStorage } from './storage/indexeddb.js';
import { createBag } from './ui/bag.js';
import { mayClose } from './ui/confirm.js';
import { createEntry } from './ui/entry.js';
import { errorAlert, errorCodeOf } from './ui/errors.js';
import { createHistory } from './ui/history.js';
import { homeScreen } from './ui/home.js';
import { leftOpenScreen } from './ui/left-open.js';
import { createMatrix } from './ui/matrix.js';
import { element } from './ui/dom.js';
import { settingsScreen } from './ui/settings.js';
import { showSetup } from './ui/setup.js';

navigator.serviceWorker?.register('sw.js');

const practiceLog = createPracticeLog({ storage: createIndexedDbStorage(), clock: () => new Date() });
const main = document.querySelector('main');

function show(requestedLanguage, screen) {
  const { language, texts } = textsFor(requestedLanguage);
  document.documentElement.lang = language;
  document.title = texts.appName;
  main.replaceChildren(...screen(texts, language));
}

const entry = createEntry({ practiceLog, show, leave: () => showHome() });
const history = createHistory({ practiceLog, show, leave: () => showHome() });
const matrix = createMatrix({ practiceLog, show, leave: () => showHome() });
const bagScreen = createBag({ practiceLog, show, leave: () => showHome() });

async function showHome(error = null) {
  const { settings, bag, openSession } = await practiceLog.currentState();
  show(settings.language, (texts, language) => [
    ...homeScreen({
      texts,
      language,
      bag,
      openSession,
      startSession,
      continueSession: () => entry.open(),
      openBag: bagScreen.open,
      openMatrix: matrix.open,
      openHistory: history.open,
      openSettings: showSettings,
    }),
    ...errorAlert(texts, error),
  ]);
}

async function startSession(event) {
  event.target.disabled = true;
  try {
    await practiceLog.startSession();
  } catch (failure) {
    await showHome(errorCodeOf(failure));
    return;
  }
  await entry.open();
}

async function showLeftOpenPrompt() {
  const { settings, openSession } = await practiceLog.currentState();
  show(settings.language, (texts, language) => leftOpenScreen({
    texts,
    language,
    openSession,
    continueSession: () => entry.open(),
    async closeSession() {
      const lock = (locked) => {
        for (const each of main.querySelectorAll('button')) each.disabled = locked;
      };
      lock(true);
      if (!(await mayClose(texts, openSession))) return lock(false);
      try {
        await practiceLog.closeSessionLeftOpen();
      } catch (failure) {
        await showHome(errorCodeOf(failure));
        return;
      }
      await showHome();
    },
  }));
}

async function showSettings() {
  const { settings } = await practiceLog.currentState();
  show(settings.language, (texts) => settingsScreen({
    texts,
    settings,
    back: () => showHome(),
    async changeLanguage(language) {
      await practiceLog.changeLanguage(language);
      await showSettings();
    },
  }));
}

const { setupDone, openSession } = await practiceLog.currentState();
if (openSession) {
  await showLeftOpenPrompt();
} else if (setupDone) {
  await showHome();
} else {
  navigator.storage?.persist?.();
  showSetup({
    show,
    async finish(setup) {
      await practiceLog.completeSetup(setup);
      await showHome();
    },
  });
}
