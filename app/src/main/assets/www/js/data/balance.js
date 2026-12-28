// Tunable numbers. Nothing in here touches the DOM.

export const DT = 0.1; // fixed simulation step, in seconds
export const QUARTER = 120; // seconds of play per fiscal quarter
export const DAYS = 30; // displayed fiscal days per quarter
export const CAREER_QUARTERS = 12;

export const CAPS = { feed: 500, soil: 100 };

export const CHARTERS = {
  easy: {
    id: 'easy',
    name: 'Family Concern',
    tag: 'Gentle',
    blurb: 'Patient shareholders, most of them cousins. The target rises, but it says sorry.',
    cash: 2000, trust: 85,
    targetBase: 2.2, targetGrow: 0.90, targetCurve: 0.022,
    boardMul: 0.75, scrutinyMul: 0.8, trustLossMul: 0.8, costMul: 0.92, inflation: 0.012,
    strikes: 4, overdraft: 30, scoreMul: 0.75,
  },
  normal: {
    id: 'normal',
    name: 'Limited Company',
    tag: 'Standard',
    blurb: 'Limited liability, unlimited expectations. How the business was meant to be run.',
    cash: 1600, trust: 80,
    targetBase: 2.9, targetGrow: 1.15, targetCurve: 0.040,
    boardMul: 1, scrutinyMul: 1, trustLossMul: 1, costMul: 1, inflation: 0.02,
    strikes: 3, overdraft: 20, scoreMul: 1,
  },
  hard: {
    id: 'hard',
    name: 'Hostile Takeover',
    tag: 'Unforgiving',
    blurb: 'The new owners bought you with your own money and would like it back by Friday.',
    cash: 1300, trust: 70,
    targetBase: 3.5, targetGrow: 1.45, targetCurve: 0.055,
    boardMul: 1.2, scrutinyMul: 1.2, trustLossMul: 1.15, costMul: 1.06, inflation: 0.026,
    strikes: 2, overdraft: 14, scoreMul: 1.5,
  },
};

export const MODES = {
  career: {
    id: 'career', name: 'Career',
    blurb: 'Twelve quarters, then a flotation. The public buys the company and finds out what is in it.',
  },
  endless: {
    id: 'endless', name: 'Endless',
    blurb: 'No final quarter. The target rises until you do not.',
  },
};

export const SEASONS = [
  { id: 'spring', name: 'Spring', feedMul: 1.05, demandMul: 1.0 },
  { id: 'summer', name: 'Summer', feedMul: 1.15, demandMul: 1.06 },
  { id: 'autumn', name: 'Autumn', feedMul: 1.0, demandMul: 1.0 },
  { id: 'winter', name: 'Winter', feedMul: 0.78, demandMul: 0.96 },
];

export const DIVISIONS = [
  { id: 'land', no: '01', name: 'The Land', short: 'Land', sub: 'Farmland & pasture' },
  { id: 'factory', no: '02', name: 'The Factory', short: 'Factory', sub: 'Feedlot & line' },
  { id: 'counter', no: '03', name: 'The Counter', short: 'Counter', sub: 'Restaurant' },
  { id: 'board', no: '04', name: 'The Boardroom', short: 'HQ', sub: 'Headquarters' },
];
