import { clubLabelWithName } from './club-label.js';
import { confirmed } from './confirm.js';
import { button, element } from './dom.js';
import { errorAlert, errorCodeOf } from './errors.js';
import { formatMoment } from './session-heading.js';
import { createShotEditing, shotDistances } from './shot-editing.js';

function durationText(texts, { durationMinutes }) {
  if (durationMinutes === null) return texts.stillOpen;
  return texts.duration(Math.floor(durationMinutes / 60), durationMinutes % 60);
}

export function createHistory({ practiceLog, show, leave, sessionDeleted }) {
  let sessionId = null;
  const editing = createShotEditing({ practiceLog, redraw: showDetail });

  async function showList(error = null) {
    editing.stop();
    const { settings, sessions } = await practiceLog.currentState();
    show(settings.language, (texts, language) => [
      element('h1', {}, texts.sessions),
      ...(sessions.length === 0 ? [element('p', {}, texts.noSessions)] : []),
      element('ul', { className: 'sessions' }, ...sessions.map((session) => element('li', {},
        button(
          [
            formatMoment(language, session.startedAt),
            durationText(texts, session),
            texts.shotCount(session.shotCount),
          ].join(' · '),
          () => {
            sessionId = session.id;
            showDetail();
          },
          { className: 'wide secondary' },
        ),
      ))),
      ...errorAlert(texts, error),
      button(texts.back, leave, { className: 'wide secondary' }),
    ]);
  }

  async function showDetail(error = null) {
    const { settings, clubs } = await practiceLog.currentState();
    let detail;
    try {
      detail = await practiceLog.sessionDetail(sessionId);
    } catch (failure) {
      return showList(errorCodeOf(failure));
    }
    show(settings.language, (texts, language) => {
      const unit = texts.units[settings.distanceUnit];
      if (editing.active) return editing.screen(texts, { unit, clubs });
      return [
        element('h1', {}, formatMoment(language, detail.startedAt)),
        element('p', {}, durationText(texts, detail)),
        ...detail.groups.flatMap(({ club, swingLength, shots }) => [
          element('h2', {}, `${clubLabelWithName(texts, club)} · ${texts.swingNames[swingLength]}`),
          element('ul', { className: 'shots' }, ...shots.map((shot) =>
            editing.row(texts, shot, shotDistances(texts, unit, shot)),
          )),
        ]),
        ...errorAlert(texts, error ?? editing.error),
        button(texts.deleteSession, () => deleteSession(texts), { className: 'wide secondary' }),
        button(texts.back, () => showList(), { className: 'wide secondary' }),
      ];
    });
  }

  async function deleteSession(texts) {
    const question = { message: texts.confirmDeleteSession, confirm: texts.deleteSession, cancel: texts.cancel };
    if (!(await confirmed(question))) return;
    try {
      await practiceLog.deleteSession(sessionId);
      await sessionDeleted();
    } catch (failure) {
      return showDetail(errorCodeOf(failure));
    }
    await showList();
  }

  return { open: () => showList() };
}
