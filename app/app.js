import { createPracticeLog } from './core/practice-log.js';
import { textsFor } from './i18n/texts.js';
import { createIndexedDbStorage } from './storage/indexeddb.js';
import { createBag } from './ui/bag.js';
import { chosen, confirmed, mayClose } from './ui/confirm.js';
import { createEntry } from './ui/entry.js';
import { errorAlert, errorCodeOf } from './ui/errors.js';
import { createHistory } from './ui/history.js';
import { homeScreen } from './ui/home.js';
import { createInstall } from './ui/install.js';
import { leftOpenScreen } from './ui/left-open.js';
import { createMatrix } from './ui/matrix.js';
import { element } from './ui/dom.js';
import { downloadExport } from './ui/export.js';
import { createScreenOn } from './ui/screen-on.js';
import { settingsScreen } from './ui/settings.js';
import { showSetup } from './ui/setup.js';

navigator.serviceWorker?.register('sw.js');

const practiceLog = createPracticeLog({ storage: createIndexedDbStorage(), clock: () => new Date() });
const main = document.querySelector('main');
const install = createInstall();
const screenOn = createScreenOn();

function show(requestedLanguage, screen) {
  const { language, texts } = textsFor(requestedLanguage);
  document.documentElement.lang = language;
  document.title = texts.appName;
  main.replaceChildren(...screen(texts, language));
}

const entry = createEntry({ practiceLog, show, leave: () => showHome() });
const history = createHistory({ practiceLog, show, leave: () => showHome(), sessionDeleted: stopScreenOnWithoutOpenSession });
const matrix = createMatrix({ practiceLog, show, leave: () => showHome() });
const bagScreen = createBag({ practiceLog, show, leave: () => showHome() });

async function showHome(error = null) {
  const { settings, bag, openSession } = await practiceLog.currentState();
  if (!openSession) screenOn.stop();
  const backupDue = await practiceLog.backupDue();
  show(settings.language, (texts, language) => [
    ...homeScreen({
      texts,
      language,
      bag,
      openSession,
      backupDue,
      exportData: exportThenShow(showHome),
      startSession,
      continueSession: openEntryWithScreenOn,
      openBag: bagScreen.open,
      openMatrix: matrix.open,
      openHistory: history.open,
      openSettings: () => showSettings(),
      installButton: install.button(texts),
    }),
    ...errorAlert(texts, error),
  ]);
}

function exportThenShow(showScreen) {
  return async (event) => {
    event.target.disabled = true;
    try {
      await downloadExport(practiceLog);
    } catch (failure) {
      await showScreen(errorCodeOf(failure));
      return;
    }
    await showScreen();
  };
}

async function startSession(event) {
  event.target.disabled = true;
  try {
    await practiceLog.startSession();
  } catch (failure) {
    await showHome(errorCodeOf(failure));
    return;
  }
  await openEntryWithScreenOn();
}

function openEntryWithScreenOn() {
  screenOn.start();
  return entry.open();
}

async function stopScreenOnWithoutOpenSession() {
  const { openSession } = await practiceLog.currentState();
  if (!openSession) screenOn.stop();
}

async function showLeftOpenPrompt() {
  const { settings, openSession } = await practiceLog.currentState();
  show(settings.language, (texts, language) => leftOpenScreen({
    texts,
    language,
    openSession,
    continueSession: openEntryWithScreenOn,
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

async function showSettings(error = null, { imported = false } = {}) {
  const { settings } = await practiceLog.currentState();
  show(settings.language, (texts, language) => [
    ...settingsScreen({
      texts,
      language,
      settings,
      imported,
      exportData: exportThenShow(showSettings),
      async importData(file) {
        const confirmedByGolfer = await confirmed({
          message: texts.confirmImport,
          confirm: texts.replaceData,
          cancel: texts.cancel,
        });
        if (!confirmedByGolfer) return;
        try {
          await practiceLog.importData(await file.text());
          await stopScreenOnWithoutOpenSession();
        } catch (failure) {
          await showSettings(errorCodeOf(failure));
          return;
        }
        await showSettings(null, { imported: true });
      },
      installButton: install.button(texts),
      deleteAllData: () => deleteAllData(texts),
      back: () => showHome(),
      async changeLanguage(chosen) {
        await practiceLog.changeLanguage(chosen);
        await showSettings();
      },
    }),
    ...errorAlert(texts, error),
  ]);
}

async function deleteAllData(texts) {
  const offer = await chosen({
    message: texts.offerExport,
    choices: { export: texts.exportData, skip: texts.continueWithoutExport },
    cancel: texts.cancel,
  });
  if (!offer) return;
  try {
    if (offer === 'export') await downloadExport(practiceLog);
    const confirmedByGolfer = await confirmed({
      message: texts.confirmDeleteAll,
      confirm: texts.deleteAllData,
      cancel: texts.cancel,
    });
    if (!confirmedByGolfer) return await showSettings();
    await practiceLog.deleteAllData();
    screenOn.stop();
  } catch (failure) {
    await showSettings(errorCodeOf(failure));
    return;
  }
  startSetup();
}

function startSetup() {
  navigator.storage?.persist?.();
  showSetup({
    show,
    async finish(setup) {
      await practiceLog.completeSetup(setup);
      await showHome();
    },
  });
}

const { setupDone, openSession } = await practiceLog.currentState();
if (openSession) {
  await showLeftOpenPrompt();
} else if (setupDone) {
  await showHome();
} else {
  startSetup();
}
