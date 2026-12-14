import { clubLabel } from './club-label.js';
import { button, element } from './dom.js';

export function homeScreen({ texts, bag, openSettings }) {
  return [
    element('h1', {}, texts.appName),
    element('h2', {}, texts.bag),
    element('ul', {}, ...bag.map(({ catalogueKey, name }) => {
      const label = clubLabel(texts, catalogueKey);
      return element('li', {}, name ? `${label} · ${name}` : label);
    })),
    button(texts.settings, openSettings, { className: 'wide secondary' }),
  ];
}
