import { catalogue, inCatalogueOrder } from '../core/catalogue.js';
import { DomainError } from '../core/domain-error.js';
import { distanceUnits, languages } from '../core/practice-log.js';
import { catalogues, textsFor } from '../i18n/texts.js';
import { clubLabel } from './club-label.js';
import { button, element } from './dom.js';

export function showSetup({ show, finish }) {
  const draft = { language: null, distanceUnit: null, clubs: [] };
  let error = null;

  function languageStep() {
    const { texts } = textsFor(draft.language);
    const headings = languages.map((language) => element('span', { lang: language }, catalogues[language].language));
    show(draft.language, [
      element('h1', {}, texts.appName),
      element('p', {}, texts.tagline),
      element('h2', {}, headings[0], ' / ', headings[1]),
      ...languages.map((language) =>
        button(catalogues[language].languageName, () => {
          draft.language = language;
          unitStep();
        }, { lang: language, className: 'wide' }),
      ),
    ]);
  }

  function unitStep() {
    const { texts } = textsFor(draft.language);
    show(draft.language, [
      element('h1', {}, texts.distanceUnit),
      element('p', { className: 'warning' }, texts.unitWarning),
      ...distanceUnits.map((unit) =>
        button(texts[unit], () => {
          draft.distanceUnit = unit;
          bagStep();
        }, { className: 'wide' }),
      ),
      button(texts.back, languageStep, { className: 'wide secondary' }),
    ]);
  }

  function bagStep() {
    const { texts } = textsFor(draft.language);
    show(draft.language, [
      element('h1', {}, texts.bag),
      element('p', {}, texts.bagHint),
      element('div', { className: 'catalogue' }, ...catalogue.map((catalogueKey) =>
        button(clubLabel(texts, catalogueKey), () => {
          draft.clubs = inCatalogueOrder([...draft.clubs, { catalogueKey, name: '' }]);
          error = null;
          bagStep();
        }, { className: 'secondary' }),
      )),
      element('ul', { className: 'chosen' }, ...draft.clubs.map((club) => chosenClub(texts, club))),
      ...(error ? [element('p', { role: 'alert', className: 'warning' }, texts.errors[error])] : []),
      button(texts.finishSetup, submit, { className: 'wide' }),
      button(texts.back, unitStep, { className: 'wide secondary' }),
    ]);
  }

  function chosenClub(texts, club) {
    const label = clubLabel(texts, club.catalogueKey);
    return element('li', {},
      element('span', {}, label),
      element('input', {
        value: club.name,
        placeholder: texts.namePlaceholder,
        'aria-label': texts.nameFor(label),
        oninput: (event) => { club.name = event.target.value; },
      }),
      button('✕', () => {
        draft.clubs = draft.clubs.filter((other) => other !== club);
        bagStep();
      }, { className: 'secondary', 'aria-label': texts.removeClub(label) }),
    );
  }

  async function submit(event) {
    event.target.disabled = true;
    try {
      await finish(draft);
    } catch (failure) {
      if (failure instanceof DomainError) {
        error = failure.code;
      } else {
        console.error(failure);
        error = 'storage-failed';
      }
      bagStep();
    }
  }

  languageStep();
}
