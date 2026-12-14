import { catalogue } from '../core/catalogue.js';
import { clubLabel, clubLabelWithName } from './club-label.js';
import { button, element } from './dom.js';
import { errorAlert, errorCodeOf } from './errors.js';

const emptyDraft = () => ({ catalogueKey: null, name: '' });

export function createBag({ practiceLog, show, leave }) {
  let draft = emptyDraft();
  let error = null;

  async function render() {
    const { settings, clubs, bag } = await practiceLog.currentState();
    const retired = clubs.filter((club) => club.retired);
    show(settings.language, (texts) => [
      element('h1', {}, texts.bag),
      clubList(texts, bag, texts.retire, texts.retireClub, (club) => practiceLog.retireClub(club.id)),
      ...errorAlert(texts, error),
      ...(retired.length === 0
        ? []
        : [
            element('h2', {}, texts.retiredClubs),
            clubList(texts, retired, texts.putBack, texts.putClubBack, (club) => practiceLog.putClubBack(club.id)),
          ]),
      element('h2', {}, texts.addClub),
      addForm(texts),
      button(texts.back, leave, { className: 'wide secondary' }),
    ]);
  }

  async function run(command, onSuccess = () => {}) {
    try {
      await command();
      error = null;
      onSuccess();
    } catch (failure) {
      error = errorCodeOf(failure);
    }
    await render();
  }

  function clubList(texts, clubs, label, labelFor, command) {
    return element('ul', { className: 'bag-clubs' }, ...clubs.map((club) => {
      const name = clubLabelWithName(texts, club);
      return element('li', {},
        element('span', {}, name),
        button(label, () => run(() => command(club)), { className: 'secondary', 'aria-label': labelFor(name) }),
      );
    }));
  }

  function addForm(texts) {
    const submit = element('button', { type: 'submit', className: 'wide', disabled: draft.catalogueKey === null }, texts.addToBag);
    const choices = catalogue.map((catalogueKey) =>
      button(clubLabel(texts, catalogueKey), (event) => {
        draft.catalogueKey = catalogueKey;
        for (const each of choices) each.setAttribute('aria-pressed', each === event.currentTarget);
        submit.disabled = false;
      }, { className: 'choice', 'aria-pressed': draft.catalogueKey === catalogueKey }),
    );
    return element('form', {
      onsubmit: (event) => {
        event.preventDefault();
        submit.disabled = true;
        run(() => practiceLog.addClub(draft), () => { draft = emptyDraft(); });
      },
    },
      element('div', { className: 'catalogue' }, ...choices),
      element('label', { className: 'club-name' }, texts.namePlaceholder, element('input', {
        value: draft.name,
        autocomplete: 'off',
        oninput: (event) => { draft.name = event.target.value; },
      })),
      submit,
    );
  }

  return {
    open() {
      draft = emptyDraft();
      error = null;
      return render();
    },
  };
}
