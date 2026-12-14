import { button, element } from './dom.js';
import { formatMoment } from './session-heading.js';

export function leftOpenScreen({ texts, language, openSession, continueSession, closeSession }) {
  return [
    element('h1', {}, texts.continueOrClose(formatMoment(language, openSession.startedAt))),
    button(texts.continueSession, continueSession, { className: 'wide' }),
    button(texts.closeSession, closeSession, { className: 'wide secondary' }),
  ];
}
