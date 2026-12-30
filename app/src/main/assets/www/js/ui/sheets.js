// Every sheet of paper the company produces.
import { h, $$, cash, acct, signed } from './dom.js';
import { openModal } from './modals.js';
import { icon } from '../render/icons.js';
import { CHARTERS, MODES, DIVISIONS, CAREER_QUARTERS } from '../data/balance.js';
import { GUIDE, CAUSES, METERS, QUARTER_REMARKS } from '../data/copy.js';
import { RESOLUTION_BY_ID } from '../data/resolutions.js';
import { DILEMMA_BY_ID } from '../data/events.js';
import { ACHIEVEMENTS } from '../data/achievements.js';
import { ENDINGS } from '../data/endings.js';
import { rates } from '../sim/model.js';
import { describeFx, scaleCash } from '../sim/effects.js';
import { choiceReasons } from '../sim/engine.js';
import { appVersion } from '../bridge.js';

const chips = (list) => h('span', { class: 'chips' }, list.map((x) => h('span', { class: `chip ${x.good === true ? 'good' : x.good === false ? 'bad' : ''}`, text: x.text })));
const line = (name, value, cls = '') => h('div', { class: `lrow ${cls}` }, h('span', { text: name }), h('span', { class: 'dots', 'aria-hidden': 'true' }), h('b', { text: value }));

export function charterSheet(G) {
  let mode = 'career';
  let charter = 'normal';
  const pick = (name, table, get, set) => h('div', { class: 'choices', role: 'radiogroup', 'aria-label': name }, Object.values(table).map((x) => {
    const b = h('button', { type: 'button', role: 'radio', class: 'option', 'aria-checked': String(get() === x.id), 'data-ui': `${name}-${x.id}`, onclick: () => {
      set(x.id);
      G.sound('tap');
      for (const o of b.parentNode.children) o.setAttribute('aria-checked', String(o === b));
    } }, h('span', { class: 'radio', 'aria-hidden': 'true' }), h('span', null, h('strong', null, x.name, x.tag ? h('em', { text: x.tag }) : null), h('small', { text: x.blurb })));
    return b;
  }));
  openModal({
    id: 'charter', label: 'Form 1: incorporation', title: 'Found a company',
    body: [
      G.saved && G.saved.phase !== 'over' ? h('p', { class: 'callout', text: 'Signing this dissolves your current company. Records and commendations are kept.' }) : null,
      h('h3', { text: 'Term' }), pick('mode', MODES, () => mode, (v) => { mode = v; }),
      h('h3', { text: 'Charter' }), pick('charter', CHARTERS, () => charter, (v) => { charter = v; }),
    ],
    actions: [{ label: 'Back', id: 'back', run: (m) => m.close() }, { label: 'Sign the papers', id: 'sign', primary: true, run: (m) => { m.close(true); G.found({ mode, charter }); } }],
  });
}

export function guideSheet() {
  openModal({
    id: 'guide', label: 'Management induction', title: 'Field guide',
    body: GUIDE.map((g) => h('section', { class: 'guide' }, h('h3', { text: g.h }), g.p.map((p) => h('p', { text: p })))),
    actions: [{ label: 'Close the guide', id: 'close', primary: true, run: (m) => m.close() }],
  });
}

export function menuSheet(G) {
  const S = G.S;
  const wasPaused = G.paused;
  const item = (label, id, run) => h('button', { type: 'button', class: 'btn wide', 'data-ui': id, onclick: run }, label);
  openModal({
    id: 'menu', label: 'Business suspended', title: 'A moment off the clock',
    body: [
      h('p', { text: 'Your company is saved. The balance sheet can wait.' }),
      S.resolutions.length ? h('details', { class: 'fold' }, h('summary', { text: `Resolutions in force: ${S.resolutions.length}` }),
        S.resolutions.map((id) => { const r = RESOLUTION_BY_ID[id]; return h('p', { class: 'small' }, h('b', { text: r.name }), `. ${r.pro}. ${r.con}.`); })) : null,
      h('div', { class: 'stackbtns' },
        item('Field guide', 'guide', () => guideSheet()), item('Corporate record', 'log', () => logSheet(G)),
        item('Records', 'records', () => recordsSheet(G)), item('Settings', 'settings', () => settingsSheet(G)),
        item('Save & go to title', 'quit', () => G.toTitle())),
    ],
    actions: [{ label: 'Back to work', id: 'resume', primary: true, run: (m) => { m.close(); G.setPaused(false); } }],
    onClose: () => G.setPaused(wasPaused),
  });
}

export function logSheet(G) {
  openModal({
    id: 'log', label: 'Minutes', title: 'The corporate record',
    body: [h('ol', { class: 'log' }, G.S.log.map((l) => h('li', { class: `k-${l.kind}` }, h('span', { class: 'when', text: `Q${l.q} D${l.d}` }), h('span', { text: l.text }))))],
    actions: [{ label: 'Close', id: 'close', primary: true, run: (m) => m.close() }],
  });
}

export function whySheet(G, key) {
  const S = G.S;
  const r = rates(S);
  const M = METERS[key];
  const good = (v) => (M.good === 'up' ? v > 0 : v < 0);
  const list = (entries, unit) => (entries.length
    ? entries.map(([c, v]) => h('div', { class: `lrow ${good(v) ? 'pos' : 'neg'}` }, h('span', { text: CAUSES[c] || c }), h('span', { class: 'dots', 'aria-hidden': 'true' }), h('b', { text: `${v > 0 ? '\u25b2' : '\u25bc'} ${signed(v)}${unit}` })))
    : [h('p', { class: 'small', text: 'Nothing on record.' })]);
  const now = { trust: r.trustParts, scrutiny: r.scrutinyParts, board: r.boardParts }[key].map(([c, v]) => [c, v * 4]).filter((x) => Math.abs(x[1]) >= 0.005);
  const sort = (o) => Object.entries(o).filter((x) => Math.abs(x[1]) >= 0.05).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
  openModal({
    id: 'why', label: 'Explanatory note', title: `${M.name}: ${Math.round(S[key])}%`,
    body: [
      h('p', { text: M.blurb }),
      h('h3', { text: 'Moving it now, per day' }),
      h('div', null, now.length ? now.map(([c, v]) => h('div', { class: `lrow ${good(v) ? 'pos' : 'neg'}` }, h('span', { text: CAUSES[c] || c }), h('span', { class: 'dots', 'aria-hidden': 'true' }), h('b', { text: `${v > 0 ? '\u25b2' : '\u25bc'} ${signed(v, 2)}` }))) : h('p', { class: 'small', text: 'Nothing. Enjoy it.' })),
      h('h3', { text: 'So far this quarter' }), h('div', null, list(sort(S.why[key]), '')),
      S.q > 0 ? h('h3', { text: 'Last quarter' }) : null, S.q > 0 ? h('div', null, list(sort(S.whyLast[key]), '')) : null,
    ],
    actions: [{ label: 'Noted', id: 'close', primary: true, run: (m) => m.close() }],
  });
}

export function dilemmaSheet(G) {
  const S = G.S;
  const d = DILEMMA_BY_ID[S.dilemma];
  const body = h('div', { class: 'dilemma' }, h('p', { class: 'story', text: d.body }));
  const m = openModal({ id: 'dilemma', label: `${DIVISIONS[d.div].name}: for your decision`, title: d.title, dismissible: false, tone: 'memo', body: [body], actions: [{ label: 'Menu', id: 'sheet-menu', run: () => G.openMenu() }], onBack: () => G.openMenu() });
  const whys = choiceReasons(S, d.choices, scaleCash);
  const opts = d.choices.map((c, i) => {
    const why = whys[i];
    const b = h('button', { type: 'button', class: `option choice ${why ? 'blocked' : ''}`, 'data-ui': `choice${i}`, 'aria-disabled': String(!!why), onclick: () => {
      if (why) { G.deny(`${why}, which you do not have.`, b); return; }
      const said = G.decide(i);
      body.replaceChildren(h('p', { class: 'picked', text: c.label }), h('p', { class: 'story', text: said }));
      m.onBack = null;
      m.dismissible = true;
      m.setActions([{ label: 'Carry on', id: 'carry', primary: true, run: (x) => x.close() }]);
      m.sheet.querySelector('[data-ui=carry]').focus({ preventScroll: true });
    } }, h('span', null, h('strong', { text: c.label }), chips(describeFx(S, c.fx)), c.note ? h('small', { text: c.note }) : null, why ? h('small', { class: 'red', text: why }) : null));
    return b;
  });
  body.append(h('div', { class: 'choices' }, opts));
}

export function reviewSheet(G) {
  const S = G.S;
  const R = S.report;
  const last = S.mode === 'career' && S.q + 1 >= CAREER_QUARTERS;
  const pct = Math.round((R.adjusted / Math.max(1, R.target)) * 100);
  openModal({
    id: 'review', label: `Quarter ${R.q + 1}: board review`, title: R.met ? 'Target met' : 'Target missed', dismissible: false, tone: 'report', onBack: () => G.openMenu(),
    body: [
      h('div', { class: 'gradebox' }, h('div', { class: `grade g${R.grade[0]}`, 'aria-label': `Grade ${R.grade}` }, h('span', { text: R.grade })), h('p', { text: QUARTER_REMARKS[R.grade] })),
      h('div', { class: 'ledger' },
        line(`Revenue, ${$$(R.sold)} burgers`, acct(R.revenue)), line('Running costs', acct(-R.running)),
        line(R.cooked ? 'Trading profit, as reported' : 'Trading profit', acct(R.adjusted), 'total'),
        line('Board target', acct(R.target)), line('Achieved', `${pct}%`, R.met ? 'pos' : 'neg'),
        h('p', { class: 'small', text: 'Exceptional items, which management would rather not discuss' }),
        line('Day orders', acct(-R.orders)), line('Capital works', acct(-R.capital)), line('Decisions, fines & credit', acct(R.other - R.bonus)),
        line(R.bonus >= 0 ? 'Performance bonus' : 'Performance clawback', acct(R.bonus), R.bonus >= 0 ? 'pos' : 'neg'),
        line('Closing cash', acct(R.close), 'total')),
      h('div', { class: 'trio' },
        h('div', null, h('span', { text: 'Trust' }), h('b', { text: `${Math.round(R.trust)}%` }), h('small', { text: `was ${Math.round(R.trust0)}%` })),
        h('div', null, h('span', { text: 'Scrutiny' }), h('b', { text: `${Math.round(R.scrutiny)}%` }), h('small', { text: `was ${Math.round(R.scrutiny0)}%` })),
        h('div', null, h('span', { text: 'Board pressure' }), h('b', { text: `${Math.round(R.board)}%` }), h('small', { text: `${S.warnings} warning${S.warnings === 1 ? '' : 's'}` }))),
    ],
    actions: [{ label: 'Menu', id: 'sheet-menu', run: () => G.openMenu() }, { label: last ? 'Float the company' : 'To the resolutions', id: 'next', primary: true, run: (m) => { m.close(true); G.reviewDone(); } }],
  });
}

export function resolutionSheet(G) {
  const S = G.S;
  let sel = '';
  const m = openModal({
    id: 'resolution', label: `Quarter ${S.q + 1}: any other business`, title: 'Adopt one resolution', dismissible: false, onBack: () => G.openMenu(),
    body: [h('p', { text: 'Permanent, and none of them free. The board will consider your silence a choice as well, so it has disabled that.' }),
      h('div', { class: 'choices', role: 'radiogroup', 'aria-label': 'Resolutions' }, S.draft.map((id) => {
        const r = RESOLUTION_BY_ID[id];
        const b = h('button', { type: 'button', role: 'radio', class: 'option resolution', 'aria-checked': 'false', 'data-ui': `res-${id}`, onclick: () => {
          sel = id;
          G.sound('tap');
          for (const o of b.parentNode.children) o.setAttribute('aria-checked', String(o === b));
          m.sheet.querySelector('[data-ui=adopt]').disabled = false;
        } }, h('span', { class: 'radio', 'aria-hidden': 'true' }), h('span', null, h('strong', { text: r.name }), chips([{ text: r.pro, good: true }, { text: r.con, good: false }]), h('small', { text: r.why })));
        return b;
      }))],
    actions: [{ label: 'Menu', id: 'sheet-menu', run: () => G.openMenu() }, { label: 'Adopt', id: 'adopt', primary: true, run: (x) => { if (!sel) return; x.close(true); G.adoptResolution(sel); } }],
  });
  m.sheet.querySelector('[data-ui=adopt]').disabled = true;
}

export function overSheet(G, r, isBest) {
  const S = G.S;
  const E = r.ending;
  const again = { label: 'Found another', id: 'again', primary: true, run: (m) => { m.close(true); G.toTitle(true); G.openCharter(); } };
  const title = { label: 'Title', id: 'totitle', run: (m) => { m.close(true); G.toTitle(true); } };
  const second = () => openModal({
    id: 'ledger2', label: 'Not for circulation', title: 'The second ledger', dismissible: false, tone: 'dark', onBack: () => G.toTitle(true),
    body: [
      h('p', { text: 'Costs that did not appear in the accounts, because nobody sent an invoice.' }),
      h('div', { class: 'ledger' }, r.rows.map((x) => line(x.name, x.zero ? 'none' : x.text, x.zero ? 'nil' : 'neg')), line('Kindnesses, uninvoiced', r.deeds, 'pos')),
      h('div', { class: 'gradebox' }, h('div', { class: `grade g${r.conscienceGrade}`, 'aria-label': `Conscience grade ${r.conscienceGrade}` }, h('span', { text: r.conscienceGrade })), h('p', { text: r.conscienceRemark })),
      h('p', { class: 'small', text: 'This grade is not included in your score. The auditors were clear about that.' }),
    ],
    actions: [title, again],
  });
  openModal({
    id: 'over', label: r.win ? 'Final shareholder report' : 'Final shareholder report (abridged)', title: E.title, dismissible: false, tone: 'report', onBack: () => G.toTitle(true),
    body: [
      h('p', { class: `stamp ${r.win ? 'good' : ''}`, text: E.stamp }),
      h('p', { class: 'story', text: E.text }),
      h('div', { class: 'ledger' },
        line('Charter', CHARTERS[S.charter].name), line('Quarters completed', String(r.quarters)), line('Burgers served', $$(r.sold)),
        line('Closing cash', acct(S.cash)), S.debt > 0 ? line('Debt', acct(-S.debt)) : null,
        line(r.win ? 'Flotation value' : 'Value, theoretically', cash(r.valuation), 'total'), line('Score', $$(r.score), 'total')),
      isBest ? h('p', { class: 'callout good', text: 'A new best for this charter. The portrait will be updated.' }) : null,
      h('p', { class: 'small', text: `You will be remembered as: ${E.name}.` }),
    ],
    actions: [{ label: 'Open the second ledger', id: 'second', primary: true, run: (m) => { m.close(true); G.sound('news'); second(); } }],
  });
}

export function recordsSheet(G) {
  const M = G.meta;
  const best = [];
  for (const mode of Object.values(MODES)) for (const ch of Object.values(CHARTERS)) {
    const b = M.best[`${mode.id}/${ch.id}`];
    best.push(h('div', { class: 'bestrow' }, h('span', null, h('strong', { text: ch.name }), h('small', { text: mode.name })),
      b ? h('span', { class: 'r' }, h('b', { text: $$(b.score) }), h('small', { text: `${b.quarters} quarter${b.quarters === 1 ? '' : 's'}, ${cash(b.valuation)}` })) : h('span', { class: 'r' }, h('small', { text: 'No entry' }))));
  }
  const got = ACHIEVEMENTS.filter((a) => M.achievements[a.id]).length;
  const found = ENDINGS.filter((e) => M.endings[e.id]).length;
  openModal({
    id: 'records', label: 'Archive', title: 'Records',
    body: [
      h('div', { class: 'trio' },
        h('div', null, h('span', { text: 'Companies' }), h('b', { text: $$(M.founded) }), h('small', { text: `${M.floated} floated` })),
        h('div', null, h('span', { text: 'Burgers' }), h('b', { text: $$(M.burgers) }), h('small', { text: 'served' })),
        h('div', null, h('span', { text: 'Dilemmas' }), h('b', { text: $$(M.decided) }), h('small', { text: 'settled' }))),
      h('h3', { text: 'Best scores' }), best,
      h('h3', { text: `Commendations, ${got} of ${ACHIEVEMENTS.length}` }),
      h('ul', { class: 'awards' }, ACHIEVEMENTS.map((a) => h('li', { class: M.achievements[a.id] ? 'got' : '' }, icon(M.achievements[a.id] ? 'check' : 'box'), h('span', null, h('strong', { text: a.name }), h('small', { text: a.desc }))))),
      h('h3', { text: `Endings, ${found} of ${ENDINGS.length}` }),
      h('ul', { class: 'awards' }, ENDINGS.map((e) => h('li', { class: M.endings[e.id] ? 'got' : '' }, icon(M.endings[e.id] ? 'check' : 'box'), h('span', null, h('strong', { text: M.endings[e.id] ? e.name : 'Sealed' }), h('small', { text: M.endings[e.id] ? e.title : e.win ? 'A flotation' : 'A departure' }))))),
    ],
    actions: [{ label: 'Close', id: 'close', primary: true, run: (m) => m.close() }],
  });
}

export function settingsSheet(G) {
  const s = G.settings;
  const slider = (label, key) => {
    const out = h('output', { text: `${Math.round(s[key] * 100)}%` });
    const input = h('input', { type: 'range', min: '0', max: '1', step: '0.05', value: String(s[key]), 'aria-label': label, 'data-ui': `vol-${key}`, oninput: (e) => {
      s[key] = Number(e.target.value);
      out.textContent = `${Math.round(s[key] * 100)}%`;
      if (s.muted) { s.muted = false; mute.setAttribute('aria-checked', 'false'); }
      if (key === 'music') G.musicTouched();
      G.applySettings();
    }, onchange: () => { if (key === 'sfx') G.sound('buy'); } });
    return h('label', { class: 'setting' }, h('span', { class: 'slabel' }, label, out), input);
  };
  const toggle = (label, note, get, set, id) => {
    const b = h('button', { type: 'button', class: 'setting toggle', role: 'switch', 'aria-checked': String(get()), 'data-ui': id, onclick: () => { set(!get()); b.setAttribute('aria-checked', String(get())); G.applySettings(); G.sound(get() ? 'on' : 'off'); G.buzz('tap'); } },
      h('span', null, h('strong', { text: label }), note ? h('small', { text: note }) : null), h('span', { class: 'switch', 'aria-hidden': 'true' }, h('i')));
    return b;
  };
  const mute = toggle('Mute everything', '', () => s.muted, (v) => { s.muted = v; }, 'mute');
  openModal({
    id: 'settings', label: 'Premises', title: 'Settings',
    body: [
      slider('Music', 'music'), slider('Sound effects', 'sfx'), mute,
      toggle('Vibration', 'A small buzz for large decisions.', () => s.haptics, (v) => { s.haptics = v; }, 'haptics'),
      toggle('Reduced motion', 'Stills the illustrations and most animation.', () => G.still(), (v) => { s.motion = v ? 'reduced' : 'full'; }, 'motion'),
      h('button', { type: 'button', class: 'btn danger wide', 'data-ui': 'shred', onclick: () => shredSheet(G) }, 'Shred company records'),
      h('p', { class: 'small', text: `Margin & Mustard ${appVersion()}. Set in Libre Caslon and Libre Franklin, used under the SIL Open Font License.` }),
    ],
    actions: [{ label: 'Done', id: 'done', primary: true, run: (m) => m.close() }],
  });
}

function shredSheet(G) {
  openModal({
    id: 'shred', label: 'Irreversible', title: 'Shred everything?',
    body: [h('p', { text: 'This destroys the current company, all scores, commendations, endings and settings. There is no copy. We checked, and then we shredded the list of copies.' })],
    actions: [{ label: 'Keep them', id: 'keep', primary: true, run: (m) => m.close() }, { label: 'Shred', id: 'shred-yes', danger: true, run: () => G.shred() }],
  });
}

export function exitSheet(G) {
  openModal({
    id: 'exit', label: 'End of day', title: 'Leave the office?',
    body: [h('p', { text: 'Your company is saved. The lights go off by themselves.' })],
    actions: [{ label: 'Stay', id: 'stay', primary: true, run: (m) => m.close() }, { label: 'Leave', id: 'leave', run: (m) => { m.close(); G.exit(); } }],
  });
}
