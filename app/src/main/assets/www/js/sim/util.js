export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// Seeded generator (same family as the original game). The seed lives in the state, so runs replay exactly.
export function rnd(S) {
  S.seed = (Math.imul(S.seed, 1664525) + 1013904223) >>> 0;
  // The low bits of an LCG are weak; mix before use.
  let z = S.seed;
  z = Math.imul(z ^ (z >>> 15), 0x2c1b3c6d);
  z = Math.imul(z ^ (z >>> 12), 0x297a2d39);
  z = (z ^ (z >>> 15)) >>> 0;
  return z / 4294967296;
}

export function pickWeighted(S, items, weightOf) {
  let total = 0;
  const w = items.map((it) => {
    const v = Math.max(0, weightOf(it));
    total += v;
    return v;
  });
  if (total <= 0) return null;
  let r = rnd(S) * total;
  for (let i = 0; i < items.length; i++) {
    r -= w[i];
    if (r < 0) return items[i];
  }
  return items[items.length - 1];
}

export const money = (n) => {
  const v = Math.round(Math.abs(n));
  return (n < 0 && v > 0 ? '\u2212$' : '$') + v.toLocaleString('en-US');
};
export const rate = (n) => (n < 0 ? '\u2212$' : '+$') + Math.abs(n).toFixed(2);
