// Prints a balance table for the scripted players: node tools/balance.mjs [seeds]
import { run, BOTS } from './bots.mjs';
import { result } from '../app/src/main/assets/www/js/sim/score.js';

const n = Number(process.argv[2]) || 12;
for (const charter of ['easy', 'normal', 'hard']) {
  for (const bot of Object.keys(BOTS)) {
    const ends = {};
    let t = 0; let peak = 0; let score = 0; let con = 0; let tmin = 1e9; let val = 0;
    for (let i = 0; i < n; i++) {
      const S = run(bot, { charter, seed: 1000 + i * 7919 });
      const r = result(S);
      ends[S.over || 'time'] = (ends[S.over || 'time'] || 0) + 1;
      t += S.t; tmin = Math.min(tmin, S.t); peak += S.peakCash; score += r.score; con += r.conscience; val += r.valuation;
    }
    const f = (x) => String(Math.round(x / n)).padStart(6);
    console.log(charter.padEnd(7), bot.padEnd(6), JSON.stringify(ends).padEnd(44), 'avgT', f(t), 'minT', Math.round(tmin), 'peak', f(peak), 'val', f(val), 'score', f(score), 'conscience', f(con));
  }
}
if (process.argv[3]) {
  const S = run(process.argv[3], { charter: process.argv[4] || 'normal', seed: 4242 }, { pause: (s) => {
    if (s.phase === 'review') { const r = s.report; console.log(`Q${r.q + 1} ${r.grade} rev ${Math.round(r.revenue)} adj ${Math.round(r.adjusted)}/${Math.round(r.target)} orders ${Math.round(r.orders)} capex ${Math.round(r.capital)} cash ${Math.round(s.cash)} trust ${Math.round(s.trust)} scr ${Math.round(s.scrutiny)} board ${Math.round(s.board)} morale ${Math.round(s.morale)} soil ${Math.round(s.soil)} cattle ${Math.round(s.cattle)} feed ${Math.round(s.feed)} pat ${Math.round(s.patties)} up ${Object.values(s.up).join('')} w${s.warnings}`); }
  } });
  console.log(S.over, S.t);
}
