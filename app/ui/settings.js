import { languages } from '../core/practice-log.js';
import { catalogues } from '../i18n/texts.js';
import { button, element } from './dom.js';

export function settingsScreen({ texts, settings, changeLanguage, back }) {
  return [
    element('h1', {}, texts.settings),
    element('h2', {}, texts.language),
    ...languages.map((language) =>
      button(catalogues[language].languageName, () => changeLanguage(language), {
        lang: language,
        className: language === settings.language ? 'wide' : 'wide secondary',
        'aria-pressed': language === settings.language,
      }),
    ),
    element('p', {}, `${texts.distanceUnit}: ${texts[settings.distanceUnit]}`),
    button(texts.back, back, { className: 'wide secondary' }),
  ];
}
