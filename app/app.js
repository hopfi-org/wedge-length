import { createPracticeLog } from './core/practice-log.js';
import { textsFor } from './i18n/texts.js';
import { createIndexedDbStorage } from './storage/indexeddb.js';
import { createEntry } from './ui/entry.js';
import { errorCodeOf } from './ui/errors.js';
import { homeScreen } from './ui/home.js';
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
      openSettings: showSettings,
    }),
    ...(error ? [element('p', { role: 'alert', className: 'warning' }, texts.errors[error])] : []),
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

const { setupDone } = await practiceLog.currentState();
if (setupDone) {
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
