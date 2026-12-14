import { createPracticeLog } from './core/practice-log.js';
import { textsFor } from './i18n/texts.js';
import { createIndexedDbStorage } from './storage/indexeddb.js';

navigator.serviceWorker?.register('sw.js');

const practiceLog = createPracticeLog({ storage: createIndexedDbStorage(), clock: () => new Date() });
const { settings } = await practiceLog.currentState();
const { language, texts } = textsFor(settings?.language);

document.documentElement.lang = language;
document.title = texts.appName;
for (const element of document.querySelectorAll('[data-text]')) {
  element.textContent = texts[element.dataset.text];
}
