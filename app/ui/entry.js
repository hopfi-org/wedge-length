import { clubLabelWithName } from './club-label.js';
import { mayClose } from './confirm.js';
import { button, element } from './dom.js';
import { sessionHeading } from './session-heading.js';
import { createShotEditing, shotDistances } from './shot-editing.js';
import { shotForm } from './shot-form.js';

const recentShotCount = 5;
const emptyDraft = () => ({ clubId: null, swingLength: null, carry: '', total: '' });

export function createEntry({ practiceLog, show, leave }) {
  let draft = emptyDraft();
  let draftSessionId = null;
  const editing = createShotEditing({ practiceLog, redraw: render });

  async function render() {
    const state = await practiceLog.currentState();
    const { settings, clubs, openSession } = state;
    if (!openSession) return leave();
    if (openSession.id !== draftSessionId) {
      draft = emptyDraft();
      draftSessionId = openSession.id;
    }
    if (!state.bag.some((club) => club.id === draft.clubId)) draft.clubId = null;
    show(settings.language, (texts) => (editing.active
      ? editing.screen(texts, { unit: texts.units[settings.distanceUnit], clubs })
      : recordScreen(texts, state)));
  }

  function recordScreen(texts, { settings, bag, clubs, openSession }) {
    const unit = texts.units[settings.distanceUnit];
    const summary = (shot) => [
      clubLabelWithName(texts, clubs.find((club) => club.id === shot.clubId)),
      texts.swingNames[shot.swingLength],
      ...shotDistances(texts, unit, shot),
    ];
    return [
      sessionHeading(texts, settings.language, openSession),
      shotForm({
        texts,
        unit,
        clubs: bag,
        draft,
        error: editing.error,
        submitLabel: texts.saveShot,
        submit: (entry) => editing.run(
          () => practiceLog.recordShot(entry),
          () => Object.assign(draft, { carry: '', total: '' }),
        ),
      }),
      element('h2', {}, texts.recentShots),
      element('ul', { className: 'shots' }, ...openSession.shots
        .slice(-recentShotCount)
        .reverse()
        .map((shot) => editing.row(texts, shot, summary(shot)))),
      button(texts.closeSession, () => closeSession(texts, openSession), { className: 'wide secondary' }),
      button(texts.home, () => { editing.stop(); leave(); }, { className: 'wide secondary' }),
    ];
  }

  async function closeSession(texts, session) {
    if (!(await mayClose(texts, session))) return;
    await editing.run(() => practiceLog.closeSession());
  }

  return {
    open() {
      editing.stop();
      return render();
    },
  };
}
