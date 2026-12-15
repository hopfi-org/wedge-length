import { languages } from '../core/settings.js';
import { catalogues } from '../i18n/texts.js';
import { button, element } from './dom.js';
import { formatMoment } from './session-heading.js';

export function settingsScreen({ texts, language, settings, imported, changeLanguage, exportData, importData, installButton, deleteAllData, back }) {
  const picker = element('input', {
    type: 'file',
    accept: '.json,application/json',
    hidden: true,
    onchange() {
      const [file] = picker.files;
      // Choosing the same file again fires no change event unless the input is emptied.
      picker.value = '';
      if (file) importData(file);
    },
  });
  return [
    element('h1', {}, texts.settings),
    element('h2', {}, texts.language),
    ...languages.map((option) =>
      button(catalogues[option].languageName, () => changeLanguage(option), {
        lang: option,
        className: option === settings.language ? 'wide' : 'wide secondary',
        'aria-pressed': option === settings.language,
      }),
    ),
    element('p', {}, `${texts.distanceUnit}: ${texts[settings.distanceUnit]}`),
    element('h2', {}, texts.backup),
    element('p', {}, texts.lastExport(settings.lastExportedAt ? formatMoment(language, settings.lastExportedAt) : texts.never)),
    button(texts.exportData, exportData, { className: 'wide' }),
    button(texts.importData, () => picker.click(), { className: 'wide secondary' }),
    picker,
    ...(imported ? [element('p', { role: 'status' }, texts.imported)] : []),
    installButton,
    button(texts.deleteAllData, deleteAllData, { className: 'wide secondary' }),
    button(texts.back, back, { className: 'wide secondary' }),
  ];
}
