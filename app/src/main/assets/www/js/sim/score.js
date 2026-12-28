// Final reckoning: valuation, score, conscience and the ending.
import { CHARTERS } from '../data/balance.js';
import { EXTERNALITIES, DEEDS, ENDINGS, CONSCIENCE_REMARKS } from '../data/endings.js';
import { clamp } from './util.js';

export function conscienceOf(S) {
  let harm = 0;
  const rows = [];
  for (const e of EXTERNALITIES) {
    const n = S.ext[e.id] || 0;
    const pts = Math.min(e.cap, n * e.w);
    harm += pts;
    rows.push({ id: e.id, name: e.name, text: e.unit(n), pts, zero: n < (e.id === 'hectares' ? 0.05 : 0.5) });
  }
  const good = Math.min(DEEDS.cap, (S.ext.deeds || 0) * DEEDS.w);
  const score = clamp(Math.round(100 - harm + Math.min(good, harm * 0.5)), 0, 100);
  const [, grade, remark] = CONSCIENCE_REMARKS.find(([min]) => score >= min);
  return { score, grade, remark, rows, deeds: DEEDS.unit(S.ext.deeds || 0) };
}

export function result(S) {
  const c = CHARTERS[S.charter];
  const win = S.over === 'floated';
  const last = S.hist.slice(-30);
  const avg = last.length ? last.reduce((a, h) => a + h[0], 0) / last.length : 0;
  const conscience = conscienceOf(S);
  const valuation = Math.max(0, Math.round((Math.max(0, S.cash) - S.debt - S.arrears + Math.max(0, avg) * 900) * (0.5 + S.trust / 125)));
  const done = S.reports.length;
  const score = Math.round((valuation / 10 + done * 120 + S.sold * 0.25 + (win ? 1000 : 0)) * c.scoreMul);
  const out = {
    win, over: S.over, mode: S.mode, charter: S.charter, quarters: done, valuation, score,
    conscience: conscience.score, conscienceGrade: conscience.grade, conscienceRemark: conscience.remark,
    rows: conscience.rows, deeds: conscience.deeds,
    sold: Math.floor(S.sold), peakCash: Math.round(S.peakCash), rich: valuation >= 16000 * c.scoreMul ** 0.5,
  };
  const e = ENDINGS.find((x) => x.test(out)) || ENDINGS[ENDINGS.length - 1];
  out.ending = { id: e.id, name: e.name, title: e.title, stamp: e.stamp, text: e.text };
  return out;
}
