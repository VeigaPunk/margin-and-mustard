// Endings are chosen from how the run ended and what the second ledger says.

export const EXTERNALITIES = [
  { id: 'hectares', name: 'Protected land cleared', unit: (n) => `${n.toFixed(1)} ha`, w: 1.1, cap: 26 },
  { id: 'water', name: 'Water taken from downstream', unit: (n) => `${Math.round(n)} ML`, w: 0.35, cap: 16 },
  { id: 'cattleLost', name: 'Cattle lost to disease', unit: (n) => `${Math.round(n)}`, w: 0.35, cap: 18 },
  { id: 'injuries', name: 'Injuries on the line', unit: (n) => `${Math.round(n)}`, w: 3.5, cap: 22 },
  { id: 'illness', name: 'Customers made unwell', unit: (n) => `${Math.round(n)}`, w: 0.45, cap: 18 },
  { id: 'wages', name: 'Wages withheld', unit: (n) => `$${Math.round(n).toLocaleString('en-US')}`, w: 0.03, cap: 24 },
  { id: 'overcharged', name: 'Charged to the hungry', unit: (n) => `$${Math.round(n).toLocaleString('en-US')}`, w: 0.02, cap: 14 },
  { id: 'fraud', name: 'Days of encouraged accounts', unit: (n) => `${Math.round(n / 4)}`, w: 0.06, cap: 18 },
  { id: 'unpaid', name: 'Invoices never paid', unit: (n) => `$${Math.round(n).toLocaleString('en-US')}`, w: 0.02, cap: 14 },
  { id: 'memos', name: 'Memos buried', unit: (n) => `${Math.round(n)}`, w: 4, cap: 22 },
];
export const DEEDS = { id: 'deeds', name: 'Kindnesses, uninvoiced', unit: (n) => `${Math.round(n)}`, w: 2, cap: 14 };

export const ENDINGS = [
  { id: 'saint', win: true, title: 'Flotation, with a clear head', stamp: 'LISTED', name: 'The Awkward Precedent',
    test: (r) => r.win && r.conscience >= 80 && r.rich,
    text: 'The company listed at noon and was worth a great deal by one. Analysts have gone through the accounts three times looking for the trick. There is a river, a wood, and a staff who say good morning. The industry has asked you not to mention how.' },
  { id: 'modest', win: true, title: 'A small, honest flotation', stamp: 'LISTED', name: 'The Modest Proposal',
    test: (r) => r.win && r.conscience >= 80,
    text: 'The shares opened quietly and stayed there. Nobody became rich, which the prospectus had warned about on page one. The lunches were good. You sleep eight hours, a figure the board regards as unexploited capacity.' },
  { id: 'respectable', win: true, title: 'Flotation, with footnotes', stamp: 'LISTED', name: 'The Respectable Figure',
    test: (r) => r.win && r.conscience >= 45 && r.rich,
    text: 'A strong debut. The prospectus runs to four hundred pages, of which the first three are read. You are described as pragmatic, by people who are looking at the footnotes and have decided to have lunch instead.' },
  { id: 'muddle', win: true, title: 'Flotation, more or less', stamp: 'LISTED', name: 'The Going Concern',
    test: (r) => r.win && r.conscience >= 45,
    text: 'The company floats, in the sense that it has not yet sunk. Some things were done that should not have been and some were not done that should. The auditors call this "a full set of accounts".' },
  { id: 'baron', win: true, title: 'A triumphant flotation', stamp: 'OVERSUBSCRIBED', name: 'The Burger Baron',
    test: (r) => r.win && r.rich,
    text: 'Oversubscribed eleven times. You rang the bell yourself. The second ledger was sold separately, to a company you also own, in a country that has agreed not to have a phone. There is no wood behind the farm now, so the view is excellent.' },
  { id: 'hollow', win: true, title: 'Flotation, briefly', stamp: 'LISTED', name: 'The Hollow Listing',
    test: (r) => r.win,
    text: 'The shares opened, looked around, and fell. All of that damage was done, and it turns out there was no money in it. A professor has written to ask if she may teach you.' },

  { id: 'brokeSaint', title: 'Bankrupt, and thanked', stamp: 'INSOLVENT', name: 'The Good Loser',
    test: (r) => r.over === 'bankrupt' && r.conscience >= 70,
    text: 'The treasury is empty. The staff clubbed together for a card, and the receivers signed it. The land will be fine. It has asked after you, in the way that land does.' },
  { id: 'broke', title: 'The numbers won', stamp: 'INSOLVENT', name: 'The Temporary Leader',
    test: (r) => r.over === 'bankrupt' && r.conscience >= 35,
    text: 'The treasury is empty. The board would like to thank you for your temporary leadership and to ask for the chair back, as it has been sold.' },
  { id: 'brokeDirty', title: 'Everything, for nothing', stamp: 'INSOLVENT', name: 'The Double Entry',
    test: (r) => r.over === 'bankrupt',
    text: 'You cut the wood, the wages and the corners, and the money still ran out. The receivers opened the second ledger, read for a while, and asked if someone could put the kettle on.' },

  { id: 'misunderstood', title: 'The public had enough', stamp: 'LICENCE WITHDRAWN', name: 'The Misread Room',
    test: (r) => r.over === 'trust' && r.conscience >= 45,
    text: 'The company has lost its licence to operate. You meant well in places, and the places were not photographed. Public relations cannot purchase a public.' },
  { id: 'pariah', title: 'Removed by popular demand', stamp: 'LICENCE WITHDRAWN', name: 'The Case Study',
    test: (r) => r.over === 'trust',
    text: 'They came with banners, then with lawyers, then with a school trip. The headquarters is to be a museum. Your office has been preserved exactly as it was, behind glass, for the children.' },

  { id: 'principled', title: 'Dismissed, with principles', stamp: 'RELIEVED OF DUTIES', name: 'The Insufficient Monster',
    test: (r) => r.over === 'dismissed' && r.conscience >= 70,
    text: 'The board has let you go. The minutes record that you were "liked, to an extent that affected results". Your replacement has already asked where the wood is, and how much it weighs.' },
  { id: 'dismissed', title: 'Dismissed by the board', stamp: 'RELIEVED OF DUTIES', name: 'The Former Executive',
    test: (r) => r.over === 'dismissed',
    text: 'You gave the board everything it asked for except the amount. Security was very polite. The box they gave you for your things was one of ours, and it has already gone at the bottom.' },
];

export const CONSCIENCE_REMARKS = [
  [90, 'A', 'The second ledger is nearly blank. The auditors assumed a printing error.'],
  [75, 'B', 'A few entries, in pencil. You could explain them, and you would.'],
  [55, 'C', 'Mixed. Several lines begin with the word "technically".'],
  [35, 'D', 'Long. The auditors asked for a second chair.'],
  [15, 'E', 'The auditors read it standing up.'],
  [-1, 'F', 'The auditors have asked to be paid in advance, and to go home.'],
];
