import { createPracticeLog } from './core/practice-log.js';
import { textsFor } from './i18n/texts.js';
import { createIndexedDbStorage } from './storage/indexeddb.js';
import { homeScreen } from './ui/home.js';
import { settingsScreen } from './ui/settings.js';
import { showSetup } from './ui/setup.js';

navigator.serviceWorker?.register('sw.js');

const practiceLog = createPracticeLog({ storage: createIndexedDbStorage(), clock: () => new Date() });
const main = document.querySelector('main');

function show(requestedLanguage, nodes) {
  const { language, texts } = textsFor(requestedLanguage);
  document.documentElement.lang = language;
  document.title = texts.appName;
  main.replaceChildren(...nodes);
}

async function showHome() {
  const { settings, bag } = await practiceLog.currentState();
  const { texts } = textsFor(settings.language);
  show(settings.language, homeScreen({ texts, bag, openSettings: showSettings }));
}

async function showSettings() {
  const { settings } = await practiceLog.currentState();
  const { texts } = textsFor(settings.language);
  show(settings.language, settingsScreen({
    texts,
    settings,
    back: showHome,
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
