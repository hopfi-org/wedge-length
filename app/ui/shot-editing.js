import { editableClubs } from '../core/shot.js';
import { confirmed } from './confirm.js';
import { button, element } from './dom.js';
import { errorCodeOf } from './errors.js';
import { shotForm } from './shot-form.js';

export function shotDistances(texts, unit, { carry, total }) {
  return [
    ...(carry === null ? [] : [`${texts.carry} ${carry} ${unit}`]),
    ...(total === null ? [] : [`${texts.total} ${total} ${unit}`]),
  ];
}

export function createShotEditing({ practiceLog, redraw }) {
  let editing = null;
  let error = null;

  async function run(command, onSuccess = () => {}) {
    try {
      await command();
      error = null;
      onSuccess();
    } catch (failure) {
      error = errorCodeOf(failure);
    }
    await redraw();
  }

  function stop() {
    editing = null;
    error = null;
  }

  function start(shot) {
    error = null;
    editing = {
      shot,
      draft: {
        clubId: shot.clubId,
        swingLength: shot.swingLength,
        carry: String(shot.carry ?? ''),
        total: String(shot.total ?? ''),
      },
    };
    redraw();
  }

  async function remove(texts, shot) {
    const question = { message: texts.confirmDeleteShot, confirm: texts.delete, cancel: texts.cancel };
    if (await confirmed(question)) await run(() => practiceLog.deleteShot(shot.id));
  }

  return {
    run,
    stop,
    get error() {
      return error;
    },
    get active() {
      return editing !== null;
    },
    row(texts, shot, summary) {
      return element('li', {},
        element('span', {}, summary.join(' · ')),
        button(texts.edit, () => start(shot), { className: 'secondary' }),
        button(texts.delete, () => remove(texts, shot), { className: 'secondary' }),
      );
    },
    screen(texts, { unit, clubs }) {
      return [
        element('h1', {}, texts.editShot),
        shotForm({
          texts,
          unit,
          clubs: editableClubs(clubs, editing.shot),
          draft: editing.draft,
          error,
          submitLabel: texts.saveChanges,
          submit: (entry) => run(() => practiceLog.editShot(editing.shot.id, entry), stop),
        }),
        button(texts.cancel, () => {
          stop();
          redraw();
        }, { className: 'wide secondary' }),
      ];
    },
  };
}
