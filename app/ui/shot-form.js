import { swingLengths } from '../core/shot.js';
import { clubLabelWithName } from './club-label.js';
import { button, element } from './dom.js';

export function shotForm({ texts, unit, clubs, draft, error, submitLabel, submit }) {
  return element('form', {
    noValidate: true,
    onsubmit: async (event) => {
      event.preventDefault();
      const save = event.target.querySelector('[type=submit]');
      save.disabled = true;
      await submit({
        clubId: draft.clubId,
        swingLength: draft.swingLength,
        carry: distanceFrom(draft.carry),
        total: distanceFrom(draft.total),
      });
    },
  },
    choice(texts.club, 'clubs', clubs.map((club) => [club.id, clubLabelWithName(texts, club)]), draft, 'clubId'),
    choice(texts.swingLength, 'swings', swingLengths.map((each) => [each, texts.swingNames[each]]), draft, 'swingLength'),
    element('div', { className: 'distances' },
      distanceField(`${texts.carry} (${unit})`, draft, 'carry'),
      distanceField(`${texts.total} (${unit})`, draft, 'total'),
    ),
    ...(error ? [element('p', { role: 'alert', className: 'warning' }, texts.errors[error])] : []),
    element('button', { type: 'submit', className: 'wide' }, submitLabel),
  );
}

function distanceFrom(typed) {
  const text = typed.trim();
  if (text === '') return null;
  return /^\d+$/.test(text) ? Number(text) : Number.NaN;
}

function choice(label, className, options, draft, key) {
  const buttons = options.map(([value, text]) =>
    button(text, (event) => {
      draft[key] = value;
      for (const each of buttons) each.setAttribute('aria-pressed', each === event.currentTarget);
    }, { className: 'choice', 'aria-pressed': draft[key] === value }),
  );
  return element('fieldset', { className }, element('legend', {}, label), ...buttons);
}

function distanceField(label, draft, key) {
  // A number input reports unreadable input as empty, which would silently drop a typo.
  const input = element('input', {
    type: 'text',
    inputMode: 'numeric',
    autocomplete: 'off',
    enterKeyHint: 'done',
    value: draft[key],
    oninput: (event) => { draft[key] = event.target.value; },
  });
  return element('label', {}, label, input);
}
