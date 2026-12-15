import { clubLabelWithName } from './club-label.js';
import { button, element } from './dom.js';
import { sessionHeading } from './session-heading.js';

export function homeScreen({ texts, language, bag, openSession, backupDue, exportData, startSession, continueSession, openBag, openMatrix, openHistory, openSettings, installButton }) {
  return [
    element('h1', {}, texts.appName),
    ...(backupDue
      ? [element('aside', { className: 'backup' },
          element('p', {}, texts.backupSuggestion),
          button(texts.exportData, exportData, { className: 'wide secondary' }),
        )]
      : []),
    ...(openSession
      ? [
          sessionHeading(texts, language, openSession),
          button(texts.continueSession, continueSession, { className: 'wide' }),
        ]
      : [button(texts.startSession, startSession, { className: 'wide' })]),
    element('h2', {}, texts.bag),
    element('ul', {}, ...bag.map((club) => element('li', {}, clubLabelWithName(texts, club)))),
    button(texts.manageBag, openBag, { className: 'wide secondary' }),
    button(texts.distanceMatrix, openMatrix, { className: 'wide secondary' }),
    button(texts.sessions, openHistory, { className: 'wide secondary' }),
    button(texts.settings, openSettings, { className: 'wide secondary' }),
    installButton,
  ];
}
