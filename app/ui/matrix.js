import { clubLabelWithName } from './club-label.js';
import { button, element } from './dom.js';
import { formatMoment } from './session-heading.js';

const views = ['all', 'session', 'range'];

export function createMatrix({ practiceLog, show, leave }) {
  async function open() {
    const { settings, sessions } = await practiceLog.currentState();
    const chosen = { view: 'all', sessionId: sessions[0]?.id ?? null, from: '', to: '' };

    show(settings.language, (texts, language) => {
      const controls = element('div', {});
      const results = element('div', {});

      async function showResults() {
        const unit = texts.units[settings.distanceUnit];
        const missingSession = chosen.view === 'session' && !chosen.sessionId;
        const { rows } = await practiceLog.distanceMatrix(filterFor(chosen));
        results.replaceChildren(
          ...(missingSession ? [element('p', {}, texts.noSessions)] : []),
          table(texts, missingSession ? rows.map(emptied) : rows),
          element('p', { className: 'legend' }, `${texts.distancesIn(unit)} ${texts.matrixLegend}`),
        );
      }

      const viewButtons = views.map((view) => button(texts.views[view], () => {
        chosen.view = view;
        for (const [index, each] of viewButtons.entries()) each.setAttribute('aria-pressed', views[index] === view);
        showControls();
        showResults();
      }, { className: 'choice', 'aria-pressed': view === chosen.view }));

      function showControls() {
        controls.replaceChildren(...{
          all: () => [],
          session: () => (sessions.length === 0 ? [] : [sessionPicker(texts, language, sessions)]),
          range: () => [element('div', { className: 'distances' }, dateField(texts.from, 'from'), dateField(texts.to, 'to'))],
        }[chosen.view]());
      }

      function sessionPicker() {
        const select = element('select', {
          onchange: () => {
            chosen.sessionId = select.value;
            showResults();
          },
        }, ...sessions.map(({ id, startedAt, shotCount }) =>
          element('option', { value: id }, `${formatMoment(language, startedAt)} · ${texts.shotCount(shotCount)}`),
        ));
        select.value = chosen.sessionId;
        return element('label', { className: 'picker' }, texts.session, select);
      }

      function dateField(label, key) {
        const input = element('input', {
          type: 'date',
          value: chosen[key],
          onchange: () => {
            chosen[key] = input.value;
            showResults();
          },
        });
        return element('label', {}, label, input);
      }

      showControls();
      showResults();
      return [
        element('h1', {}, texts.distanceMatrix),
        element('div', { className: 'views' }, ...viewButtons),
        controls,
        results,
        button(texts.back, leave, { className: 'wide secondary' }),
      ];
    });
  }

  return { open };
}

function filterFor({ view, sessionId, from, to }) {
  if (view === 'session' && sessionId) return { sessionId };
  if (view === 'range') return { from: from || null, to: to || null };
  return {};
}

function emptied(row) {
  return { ...row, cells: row.cells.map(({ swingLength }) => ({ swingLength, shotCount: 0 })) };
}

function table(texts, rows) {
  return element('table', { className: 'matrix' },
    element('thead', {}, element('tr', {},
      element('th', { scope: 'col' }, texts.club),
      ...rows[0].cells.map(({ swingLength }) => element('th', { scope: 'col' }, texts.swingNames[swingLength])),
    )),
    element('tbody', {}, ...rows.map(({ club, cells }) => {
      return element('tr', {},
        element('th', { scope: 'row' }, clubLabelWithName(texts, club)),
        ...cells.map((cell) => tableCell(texts, cell)),
      );
    })),
  );
}

function tableCell(texts, { shotCount, carry, total }) {
  return shotCount === 0
    ? element('td', { className: 'empty', 'aria-label': texts.noShots }, '–')
    : element('td', {},
        ...spreadLines(texts.carryShort, carry),
        ...spreadLines(texts.totalShort, total),
        element('small', {}, `${shotCount}×`),
      );
}

function spreadLines(label, spread) {
  if (spread === null) return [element('strong', {}, `${label} –`)];
  return [
    element('strong', {}, `${label} ${Math.floor(spread.median)}`),
    element('small', {}, `${spread.min}–${spread.max}`),
  ];
}
