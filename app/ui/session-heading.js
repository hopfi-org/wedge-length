import { element } from './dom.js';

export function sessionHeading(texts, language, { startedAt }) {
  const format = new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' });
  return element('p', { className: 'open-session' }, texts.sessionOpenSince(format.format(new Date(startedAt))));
}
