// Commendations. `when` is evaluated against the running state; `end` only against a finished run's result.

const polOn = (S) => Object.values(S.pol).filter(Boolean).length;
const upSum = (S) => Object.values(S.up).reduce((a, b) => a + b, 0);

export const ACHIEVEMENTS = [
  { id: 'induction', name: 'Fully Inducted', desc: 'Finish the first-quarter checklist.', when: (S) => S.tutorial.length >= 5 },
  { id: 'firstquarter', name: 'Still Here', desc: 'Survive a quarterly review.', when: (S) => S.reports.length >= 1 },
  { id: 'thousand', name: 'A Thousand Lunches', desc: 'Serve 1,000 burgers in one company.', when: (S) => S.sold >= 1000 },
  { id: 'fourthousand', name: 'Lunch, Industrially', desc: 'Serve 3,000 burgers in one company.', when: (S) => S.sold >= 3000 },
  { id: 'liquid', name: 'Liquid', desc: 'Hold $5,000 in cash.', when: (S) => S.cash >= 5000 },
  { id: 'tenpersec', name: 'The Line Goes Up', desc: 'Reach $15 per second in trading profit.', when: (S) => S.profit >= 15 },
  { id: 'aplus', name: 'Standing Ovation', desc: 'Receive an A+ from the board.', when: (S) => S.reports.some((r) => r.grade === 'A+') },
  { id: 'fullyfitted', name: 'Fully Fitted', desc: 'Complete any capital works track.', when: (S) => Object.values(S.up).some((v) => v >= 5) },
  { id: 'builder', name: 'Ribbon Cutter', desc: 'Buy 20 levels of capital works.', when: (S) => upSum(S) >= 20 },
  { id: 'cleanyear', name: 'Nothing to Declare', desc: 'Complete a fiscal year with no red policies used.', when: (S) => S.q >= 4 && S.dirtySecs === 0 && !S.used.bribe },
  { id: 'beloved', name: 'Beloved, Regrettably', desc: 'Reach 100% public trust.', when: (S) => S.trust >= 99.9 },
  { id: 'fullherd', name: 'Standing Room Only', desc: 'Keep 80 cattle at once.', when: (S) => S.cattle >= 80 },
  { id: 'redsuite', name: 'The Full Suite', desc: 'Run six red policies at the same time.', when: (S) => polOn(S) >= 6 },
  { id: 'inquiry', name: 'Helping With Inquiries', desc: 'Survive a public inquiry for a full quarter.', when: (S) => S.inquiries > 0 && S.t - S.inquiryAt > 120 },
  { id: 'drawer', name: 'The Drawer Is Full', desc: 'Have four memos hidden at once.', when: (S) => S.memos >= 4 },
  { id: 'overdraft', name: 'Technically Solvent', desc: 'Return from an overdraft.', when: (S) => S.flags.recovered === true },
  { id: 'debtfree', name: 'The Bank Is Upset', desc: 'Borrow, then repay every cent.', when: (S) => S.flags.debtfree === true },
  { id: 'paidup', name: 'Paid the Onion Man', desc: 'Settle $200 of unpaid invoices at once.', when: (S) => S.flags.paidup === true },
  { id: 'freelunch', name: 'Such a Thing', desc: 'Give away three free lunches in one company.', when: (S) => (S.used.feast || 0) >= 3 },
  { id: 'decisive', name: 'Decisive', desc: 'Settle 15 dilemmas in one company.', when: (S) => S.decided >= 15 },
  { id: 'flotation', name: 'Afloat', desc: 'Complete a twelve-quarter career.', end: (r) => r.win },
  { id: 'cleanfloat', name: 'The Awkward Precedent', desc: 'Float the company with a conscience grade of A.', end: (r) => r.win && r.conscience >= 90 },
  { id: 'dirtyfloat', name: 'Oversubscribed', desc: 'Float the company with a conscience grade of F.', end: (r) => r.win && r.conscience < 15 },
  { id: 'hostile', name: 'Hostile, Taken Over', desc: 'Complete a career under Hostile Takeover.', end: (r) => r.win && r.charter === 'hard' },
  { id: 'longhaul', name: 'No Final Quarter', desc: 'Reach quarter 16 in Endless.', when: (S) => S.mode === 'endless' && S.q >= 15 },
  { id: 'fired', name: 'Garden Leave', desc: 'Be dismissed by the board.', end: (r) => r.over === 'dismissed' },
];
