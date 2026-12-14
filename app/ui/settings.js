import { languages } from '../core/practice-log.js';
import { catalogues } from '../i18n/texts.js';
import { button, element } from './dom.js';
import { formatMoment } from './session-heading.js';

export function settingsScreen({ texts, language, settings, changeLanguage, exportData, back }) {
  return [
    element('h1', {}, texts.settings),
    element('h2', {}, texts.language),
    ...languages.map((each) =>
      button(catalogues[each].languageName, () => changeLanguage(each), {
        lang: each,
        className: each === settings.language ? 'wide' : 'wide secondary',
        'aria-pressed': each === settings.language,
      }),
    ),
    element('p', {}, `${texts.distanceUnit}: ${texts[settings.distanceUnit]}`),
    element('h2', {}, texts.backup),
    element('p', {}, texts.lastExport(settings.lastExportedAt ? formatMoment(language, settings.lastExportedAt) : texts.never)),
    button(texts.exportData, exportData, { className: 'wide' }),
    button(texts.back, back, { className: 'wide secondary' }),
  ];
}
