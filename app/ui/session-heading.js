import { element } from './dom.js';

export function formatMoment(language, timestamp) {
  return new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(timestamp));
}

export function sessionHeading(texts, language, { startedAt }) {
  return element('p', { className: 'open-session' }, texts.sessionOpenSince(formatMoment(language, startedAt)));
}
