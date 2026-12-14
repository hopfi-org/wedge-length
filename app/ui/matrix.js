import { clubLabelWithName } from './club-label.js';
import { button, element } from './dom.js';
import { formatMoment } from './session-heading.js';

export function createMatrix({ practiceLog, show, leave }) {
  async function open() {
    const { settings, sessions } = await practiceLog.currentState();
    const chosen = { view: 'all', sessionId: sessions[0]?.id ?? null, from: '', to: '', showRetired: false };

    show(settings.language, (texts, language) => {
      const controls = element('div', {});
      const results = element('div', {});

      const filterViews = {
        all: {
          controls: () => [],
          filter: () => ({}),
        },
        session: {
          controls: () => (sessions.length === 0 ? [element('p', {}, texts.noSessions)] : [sessionPicker()]),
          filter: () => ({ sessionId: chosen.sessionId }),
        },
        range: {
          controls: () => [element('div', { className: 'dates' }, dateField(texts.from, 'from'), dateField(texts.to, 'to'))],
          filter: () => ({ from: chosen.from || null, to: chosen.to || null }),
        },
      };
      let latestRequest = 0;

      async function showResults() {
        const request = ++latestRequest;
        const unit = texts.units[settings.distanceUnit];
        const { rows } = await practiceLog.distanceMatrix({
          ...filterViews[chosen.view].filter(),
          showRetired: chosen.showRetired,
        });
        if (request !== latestRequest) return;
        results.replaceChildren(
          table(texts, rows),
          element('p', { className: 'legend' }, `${texts.distancesIn(unit)} ${texts.matrixLegend}`),
        );
      }

      const views = Object.keys(filterViews);
      const viewButtons = views.map((view) => button(texts.views[view], () => {
        chosen.view = view;
        for (const [index, each] of viewButtons.entries()) each.setAttribute('aria-pressed', views[index] === view);
        showControls();
        showResults();
      }, { className: 'choice', 'aria-pressed': view === chosen.view }));

      const retiredToggle = button(texts.showRetired, () => {
        chosen.showRetired = !chosen.showRetired;
        retiredToggle.setAttribute('aria-pressed', chosen.showRetired);
        showResults();
      }, { className: 'choice wide', 'aria-pressed': chosen.showRetired });

      function showControls() {
        controls.replaceChildren(...filterViews[chosen.view].controls());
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
        retiredToggle,
        results,
        button(texts.back, leave, { className: 'wide secondary' }),
      ];
    });
  }

  return { open };
}

function table(texts, rows) {
  return element('table', { className: 'matrix' },
    element('thead', {}, element('tr', {},
      element('th', { scope: 'col' }, texts.club),
      ...rows[0].cells.map(({ swingLength }) => element('th', { scope: 'col' }, texts.swingNames[swingLength])),
    )),
    element('tbody', {}, ...rows.map(({ club, cells }) => {
      return element('tr', {},
        element('th', { scope: 'row' },
          clubLabelWithName(texts, club),
          ...(club.retired ? [element('small', {}, texts.retired)] : []),
        ),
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
