import { clubLabelWithName } from './club-label.js';
import { confirmed } from './confirm.js';
import { button, element } from './dom.js';
import { errorCodeOf } from './errors.js';
import { sessionHeading } from './session-heading.js';
import { shotForm } from './shot-form.js';

const recentShotCount = 5;
const emptyDraft = () => ({ clubId: null, swingLength: null, carry: '', total: '' });

export function createEntry({ practiceLog, show, leave }) {
  let draft = emptyDraft();
  let editing = null;
  let error = null;

  async function render() {
    const state = await practiceLog.currentState();
    const { settings, openSession } = state;
    if (!openSession) return leave();
    show(settings.language, (texts) => (editing ? editScreen(texts, state) : recordScreen(texts, state)));
  }

  async function run(command, succeeded = () => {}) {
    try {
      await command();
      error = null;
      succeeded();
    } catch (failure) {
      error = errorCodeOf(failure);
    }
    await render();
  }

  function recordScreen(texts, { settings, bag, clubs, openSession }) {
    const unit = texts.units[settings.distanceUnit];
    return [
      sessionHeading(texts, settings.language, openSession),
      shotForm({
        texts,
        unit,
        clubs: bag,
        draft,
        error,
        submitLabel: texts.saveShot,
        submit: (entry) => run(
          () => practiceLog.recordShot(entry),
          () => Object.assign(draft, { carry: '', total: '' }),
        ),
      }),
      element('h2', {}, texts.recentShots),
      element('ul', { className: 'shots' }, ...openSession.shots
        .slice(-recentShotCount)
        .reverse()
        .map((shot) => shotRow(texts, unit, clubs, shot))),
      button(texts.closeSession, () => closeSession(texts, openSession), { className: 'wide secondary' }),
      button(texts.home, () => { error = null; leave(); }, { className: 'wide secondary' }),
    ];
  }

  function shotRow(texts, unit, clubs, shot) {
    const summary = [
      clubLabelWithName(texts, clubs.find((club) => club.id === shot.clubId)),
      texts.swingNames[shot.swingLength],
      ...(shot.carry === null ? [] : [`${texts.carry} ${shot.carry} ${unit}`]),
      ...(shot.total === null ? [] : [`${texts.total} ${shot.total} ${unit}`]),
    ].join(' · ');
    return element('li', {},
      element('span', {}, summary),
      button(texts.edit, () => {
        error = null;
        editing = {
          shotId: shot.id,
          draft: {
            clubId: shot.clubId,
            swingLength: shot.swingLength,
            carry: String(shot.carry ?? ''),
            total: String(shot.total ?? ''),
          },
        };
        render();
      }, { className: 'secondary' }),
      button(texts.delete, async () => {
        const question = { message: texts.confirmDeleteShot, confirm: texts.delete, cancel: texts.cancel };
        if (await confirmed(question)) await run(() => practiceLog.deleteShot(shot.id));
      }, { className: 'secondary' }),
    );
  }

  function editScreen(texts, { settings, bag, clubs }) {
    const stopEditing = () => { editing = null; };
    return [
      element('h1', {}, texts.editShot),
      shotForm({
        texts,
        unit: texts.units[settings.distanceUnit],
        clubs: clubs.filter((club) => bag.some(({ id }) => id === club.id) || club.id === editing.draft.clubId),
        draft: editing.draft,
        error,
        submitLabel: texts.saveChanges,
        submit: (entry) => run(() => practiceLog.editShot(editing.shotId, entry), stopEditing),
      }),
      button(texts.cancel, () => {
        error = null;
        stopEditing();
        render();
      }, { className: 'wide secondary' }),
    ];
  }

  async function closeSession(texts, { shots }) {
    const question = { message: texts.confirmCloseEmpty, confirm: texts.deleteSession, cancel: texts.cancel };
    if (shots.length === 0 && !(await confirmed(question))) return;
    await run(() => practiceLog.closeSession(), () => { draft = emptyDraft(); });
  }

  return {
    open() {
      editing = null;
      error = null;
      return render();
    },
  };
}
