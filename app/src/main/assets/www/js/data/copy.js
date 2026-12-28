// Labels, causes, field guide, tutorial. The voice: dry, brief, never winking.

export const CAUSES = {
  clearing: 'Clearing protected land', aquifer: 'Draining the aquifer', cheapFeed: 'Questionable feed',
  guards: 'Missing safety guards', cutCorners: 'Pay & portion cuts', surge: 'Hunger-based pricing',
  books: 'Creative accounting', latePay: 'Unpaid suppliers',
  scrutiny: 'Scrutiny above 50', queue: 'Customers turned away', morale: 'Miserable staff',
  goodwill: 'Clean conduct', stewardship: 'Soil stewardship', resolution: 'Board resolutions & deals',
  outbreak: 'Outbreak & recall', memo: 'Leaked memo', audit: 'Restated accounts', injury: 'Injury on the line',
  activists: 'Activist blockade', inquiry: 'Public inquiry', incident: 'Incidents', news: 'Quiet news cycle',
  dilemma: 'Your decisions', orders: 'Day orders', attention: 'Being this large', fade: 'Public attention fades',
  compliance: 'Compliance office', lab: 'Inspection lab', target: 'Profit below target', beat: 'Profit on target',
  review: 'Quarterly review', charge: 'Restructuring charge',
};

export const METERS = {
  trust: { name: 'Public trust', good: 'up', blurb: 'Sells burgers. At zero, the company loses its licence to operate.' },
  scrutiny: { name: 'Public scrutiny', good: 'down', blurb: 'Above 50 it eats trust. At 100 there is a public inquiry.' },
  board: { name: 'Board pressure', good: 'down', blurb: 'Rises while profit is below target. At 100 you receive a formal warning.' },
};

export const TUTORIAL = [
  { id: 'sow', tab: 0, target: '[data-act="sow"]', text: 'Restore a field', coach: 'Feed grows by itself while soil lasts. Give it a hand.' },
  { id: 'cattle', tab: 0, target: '[data-act="cattle"]', text: 'Buy some cattle', coach: 'Two burgers per animal. The herd breeds, but not as fast as lunch.' },
  { id: 'rush', tab: 1, target: '[data-act="rush"]', text: 'Rush a batch', coach: 'The line runs by itself. Rushing turns cattle into stock now.' },
  { id: 'train', tab: 2, target: '[data-act="train"]', text: 'Train your staff', coach: 'Morale sets how fast the counter can serve.' },
  { id: 'grant', tab: 3, target: '[data-act="grant"]', text: 'Fund a community grant', coach: 'Buys back trust and calms scrutiny. Dearer each time you ask in a quarter.' },
];

export const GUIDE = [
  { h: 'Follow the burger', p: ['The Land grows feed. Feed keeps the herd alive. The Factory turns cattle and feed into patties. The Counter sells them. The Boardroom asks why there were not more.', 'All four divisions run at once and share one bank account. Nothing stops while you change tabs.'] },
  { h: 'What limits you', p: ['Sales are the smallest of three numbers: demand, service and stock. The Counter page names the one in the way. Spending on the other two is decoration.'] },
  { h: 'The Land', p: ['Soil sets the yield and wears out. Sowing and hedgerows restore it. Winter is lean.', 'Cattle breed while there is feed. A crowded field spreads disease.'] },
  { h: 'The Factory', p: ['Two patties per animal. Disease at 70 means an outbreak: part of the herd is culled, stock is recalled, and everybody finds out.', 'Unsold patties slowly spoil. A cold store slows that and sells spare stock wholesale.'] },
  { h: 'The Counter', p: ['Morale drains a little every day. Below 25 the public notices. Low trust means fewer customers.'] },
  { h: 'The Boardroom', p: ['The board wants trading profit above a target that rises every quarter. Fall short and pressure builds. At 100 you get a formal warning, and there are only so many of those.', 'Credit buys time. Interest is what time costs.'] },
  { h: 'Red policies', p: ['Each one helps immediately and hurts later. They raise scrutiny. Scrutiny above 50 eats trust; at 100 there is a public inquiry, a fine, and every red policy is stopped for you.', 'Use them on purpose, for a while, and repair the damage.'] },
  { h: 'Why did that happen?', p: ['Tap trust, scrutiny or board pressure at the top of the screen. The page lists what is moving it now and what moved it this quarter.'] },
  { h: 'The quarterly review', p: ['Every 30 days the board grades you on trading profit, trust and scrutiny. Meet the target for a bonus. Then you must adopt one of three resolutions. They are permanent, and none is free.'] },
  { h: 'How it ends', p: ['A career lasts twelve quarters and ends in a flotation. You can leave sooner: by running out of money, trust, or warnings.', 'There is a second ledger. You will be shown it at the end.'] },
];

export const DIVISION_NOTES = [
  ['A productive landscape. According to the landscape division.', 'The soil has been consulted and is tired.', 'Your herd is almost empty.', 'The field is standing room only.', 'Feed is running out.'],
  ['What goes in eventually comes out in the press.', 'Health warning: book a vet before disease reaches 70.', 'The line is flat out and the counter still wants more. Another production line would help.', 'The line is waiting for cattle. More pasture breeds them faster; buying some is quicker.', 'Patties are spoiling in storage.'],
  ['Every smile is included in the wage agreement.', 'Low morale is slowing the service line.', 'The queue is out of the door. A bigger kitchen, or happier staff, would serve it.', 'The counter is waiting for customers. Promotion and a brand bring them in.', 'Customers are leaving hungry. The Factory is not sending enough.'],
  ['The board appreciates your commitment to appreciation.', 'A memo exists. One day it may leave this room.', 'The board has stopped blinking.', 'Reporters are in the lobby. They have brought folding chairs.'],
];

export const QUARTER_REMARKS = {
  'A+': 'The board stood up. Two of them clapped.',
  A: 'The board is satisfied, a condition it treats quickly.',
  B: 'Acceptable. The word was underlined, not kindly.',
  C: 'The board has read your figures twice, hoping.',
  D: 'There was a long silence, which has been minuted.',
  E: 'Several directors asked who you were.',
  F: 'The report has been filed under fiction.',
};
