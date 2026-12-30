// Dilemmas (the player decides) and ambient incidents (the world decides).
//
// Effect vocabulary, applied by sim/effects.js:
//   cash trust scrutiny board morale feed soil cattle disease patties debt   -> added to the resource
//   pattiesPct cattlePct                                                     -> fraction of current stock
//   memos: +n hides something in a drawer; clearMemos empties the drawer
//   payArrears: settles unpaid invoices;  off: [policies] switches them off
//   ext: { key: n }  -> the externalities ledger, revealed at the end
//   buff: { key, val, secs, label } or an array of them (secs 0 = permanent)
//   later: { id, secs } schedules a follow-up dilemma
//   chance: { p: number | (S) => number, win: {...fx, say}, lose: {...fx, say} }
// Cash amounts scale gently with the quarter.

const pol = (S, ...ids) => ids.some((id) => S.pol[id]);

export const DILEMMAS = [
  {
    id: 'technician', div: 1, title: 'A technician has opinions',
    when: (S) => S.pol.cheapFeed || S.disease > 35, weight: 3,
    body: 'A laboratory technician has looked into the feed samples. The feed samples, they report, looked back.',
    choices: [
      { label: 'Publish the results', fx: { cash: -90, trust: 5, scrutiny: -8, disease: -25, off: ['cheapFeed'] }, say: 'Published. The public is alarmed, then oddly reassured to have been told.' },
      { label: 'Promote them away from the microscope', fx: { cash: -40, morale: -6, memos: 1 }, say: 'They are now Head of Outlook. The samples are in a drawer.' },
      { label: 'Thank them and change nothing', fx: { scrutiny: 10, morale: -3 }, say: 'They thanked you back, in writing, with a copy to someone.' },
    ],
  },
  {
    id: 'surveyor', div: 0, title: 'The map is out of date',
    when: (S) => S.pol.clearing || S.ext.hectares > 6, weight: 3,
    body: 'A surveyor notes that the protected boundary and your fence have stopped being the same thing. The boundary, she adds, has not moved.',
    choices: [
      { label: 'Move the fence back', fx: { cash: -60, trust: 5, scrutiny: -10, off: ['clearing'] }, say: 'The fence has been returned to its previous opinion.' },
      { label: 'Commission a newer map', fx: { cash: -90, scrutiny: -12, ext: { hectares: 10 }, later: { id: 'mapaudit', secs: 110 } }, say: 'The new map is excellent. Cartographers have asked to see it.' },
      { label: 'Say the birds consented', fx: { feed: 40, scrutiny: 12, ext: { hectares: 6 } }, say: 'No bird has contradicted us on the record.' },
    ],
  },
  {
    id: 'mapaudit', div: 0, chained: true, title: 'The cartographers have replied',
    body: 'Your newer map has been peer reviewed. It is described as "imaginative, particularly regarding the forest".',
    choices: [
      { label: 'Withdraw the map and apologise', fx: { cash: -120, trust: -3, scrutiny: -6 }, say: 'Withdrawn. The apology was drawn to scale.' },
      { label: 'Publish a second map to support the first', fx: { scrutiny: 18, trust: -1, memos: 1 }, say: 'Two maps now agree with each other and with nothing else.' },
    ],
  },
  {
    id: 'owl', div: 0, title: 'An owl has taken a position',
    when: (S) => S.soil > 45, weight: 1.4,
    body: 'A rare owl is nesting in the north field. It has not filed any paperwork, but several people have filed some on its behalf.',
    choices: [
      { label: 'Give the owl the field', fx: { feed: -40, trust: 6 }, say: 'The owl has accepted. It did not say thank you. It is an owl.' },
      { label: 'Name a burger after it', fx: { trust: -3, scrutiny: 4, buff: { key: 'demandAdd', val: 0.18, secs: 90, label: 'Owl burger' } }, say: 'Sales are strong. The sentence "contains no owl" tested poorly but remains legally required.' },
      { label: 'Relocate the owl, officially', fx: { cash: -70, chance: { p: 0.6, win: { say: 'The owl is now somebody else\u2019s owl.' }, lose: { scrutiny: 14, trust: -3, say: 'The owl has come back with a photographer.' } } } },
    ],
  },
  {
    id: 'river', div: 0, title: 'The river is lower than it was',
    when: (S) => S.q % 4 === 1 || S.pol.aquifer, weight: 2,
    body: 'The farms downstream have noticed that the river now arrives in the form of a rumour. They would like some of it.',
    choices: [
      { label: 'Share the water', fx: { feed: -50, trust: 6, scrutiny: -5 }, say: 'The neighbours have sent a marrow. Protocol is unclear.' },
      { label: 'Buy water in', fx: { cash: -110, soil: 6 }, say: 'Eleven tankers. We have paid for rain at retail.' },
      { label: 'Take our allocation, and theirs', fx: { feed: 70, scrutiny: 12, trust: -3, ext: { water: 30 } }, say: 'The fields are magnificent. The view downstream is of a road.' },
    ],
  },
  {
    id: 'salesman', div: 0, title: 'A man selling weather',
    when: (S) => S.q >= 1, weight: 1,
    body: 'An insurance salesman has pointed out that there is a sky over all of your fields, and that it is currently uninsured.',
    choices: [
      { label: 'Buy the policy', fx: { cash: -85, buff: { key: 'feedMul', val: 1.06, secs: 0, label: 'Crop insurance' } }, say: 'Yields are up 6%. Farmers plant better when somebody else is worried.' },
      { label: 'Trust the sky', fx: { chance: { p: 0.5, win: { say: 'It rained at the correct times. This will not be remembered as judgement.' }, lose: { feed: -45, soil: -5, say: 'Hail. The salesman sent a card.' } } } },
    ],
  },
  {
    id: 'surplus', div: 0, title: 'Feed prices have become interesting',
    when: (S) => S.feed > 170, weight: 2.4,
    body: 'There is a shortage elsewhere, which the trading desk has described as "good news, regionally".',
    choices: [
      { label: 'Sell 100 feed at the market rate', fx: { feed: -100, cash: 130 }, say: 'Sold. The silo echoes, but solvently.' },
      { label: 'Give 80 feed to the neighbours', fx: { feed: -80, trust: 7, ext: { deeds: 1 } }, say: 'They have been told it is a gift. They are looking for the invoice.' },
      { label: 'Hold for a better price', fx: { chance: { p: 0.5, win: { feed: -100, cash: 240, say: 'The price rose. Patience has been added to the brochure.' }, lose: { feed: -70, say: 'The price fell and mice attended the silo.' } } } },
    ],
  },
  {
    id: 'escape', div: 0, title: 'The herd has gone for a walk',
    when: (S) => S.cattle > 26, weight: 1.4,
    body: 'A gate was left open, or the cattle have learned gates. A number of them are now standing in a car park with evident satisfaction.',
    choices: [
      { label: 'Round them up properly', fx: { cash: -65 }, say: 'All returned. One has kept a parking ticket.' },
      { label: 'Chase them with the delivery van', fx: { cattle: -5, scrutiny: 5, trust: -1 }, say: 'Most returned. The video has a soundtrack now.' },
      { label: 'Offer burgers to anyone who helps', fx: { patties: -14, trust: 4 }, say: 'The public was helpful. The cattle found the reward tactless.' },
    ],
  },
  {
    id: 'calf', div: 0, title: 'A calf with a following',
    when: (S) => S.cattle > 10, weight: 1.4,
    body: 'A photograph of calf number 14 looking at a sunset has been seen by two million people. They would like to know what number 14 is doing later.',
    choices: [
      { label: 'Retire it to a quiet field', fx: { cattle: -1, cash: -45, trust: 7 }, say: 'Number 14 has a field, a trough and more followers than the chair.' },
      { label: 'Put it on the wrapper', fx: { scrutiny: 7, buff: { key: 'demandAdd', val: 0.22, secs: 110, label: 'Calf on the wrapper' } }, say: 'Sales are up. People look at the wrapper, then at the burger, then at us.' },
      { label: 'No comment. Lunch is at noon.', fx: { patties: 4, trust: -7 }, say: 'The two million have reached a conclusion.' },
    ],
  },

  {
    id: 'noise', div: 1, title: 'Line two is making a noise',
    when: (S) => S.up.line >= 1 || S.pol.guards, weight: 1.6,
    body: 'The noise is described by staff as "a sort of wanting". Maintenance would like to stop the line. The line would like to stop itself.',
    choices: [
      { label: 'Stop and repair it', fx: { cash: -110, morale: 4, buff: { key: 'lineMul', val: 0.5, secs: 18, label: 'Line repairs' } }, say: 'Repaired. It was a bearing. The bearing has been thanked.' },
      { label: 'Turn up the radio', fx: { chance: { p: 0.5, win: { morale: 2, say: 'The noise stopped during a ballad. Nobody has touched the dial since.' }, lose: { morale: -10, scrutiny: 7, ext: { injuries: 1 }, buff: { key: 'lineMul', val: 0.45, secs: 40, label: 'Line breakdown' }, say: 'The bearing left the building. A colleague was in its way.' } } } },
      { label: 'Run it faster, so it finishes sooner', fx: { morale: -5, ext: { injuries: 1 }, buff: { key: 'lineMul', val: 1.2, secs: 60, label: 'Line overrun' } }, say: 'Output is up. So is the first-aid budget, which is a biscuit tin.' },
    ],
  },
  {
    id: 'incident', div: 1, title: 'An incident, formerly a finger',
    when: (S) => S.pol.guards || S.ext.injuries > 1, weight: 3.2,
    body: 'There has been an incident on the line. The union calls it an accident. Legal calls it an "unscheduled contribution".',
    choices: [
      { label: 'Report it. Refit the guards.', fx: { cash: -130, morale: 10, scrutiny: 3, trust: 1, off: ['guards'] }, say: 'Reported in full. The form had a box for this, which says something about the form.' },
      { label: 'Settle, with a signature', fx: { cash: -90, memos: 1, morale: -3, ext: { injuries: 1 } }, say: 'Settled. They signed with the other hand.' },
      { label: 'Rename the incident', fx: { scrutiny: 11, morale: -12, ext: { injuries: 1 } }, say: 'It is now a "learning". Nobody on the line has asked to learn more.' },
    ],
  },
  {
    id: 'inspector', div: 1, title: 'A visit has been scheduled',
    when: (S) => S.scrutiny > 38, weight: 2.6,
    body: 'The food inspectorate will call on Thursday. They have asked for a tour, a chair, and the truth, in that order.',
    choices: [
      { label: 'Clean everything first', fx: { cash: -110, disease: -20, scrutiny: -14 }, say: 'They found nothing. It took forty people to arrange that honestly.' },
      { label: 'Let them look', fx: { chance: { p: (S) => (S.disease < 30 && !pol(S, 'cheapFeed', 'guards') ? 0.85 : 0.25), win: { scrutiny: -20, trust: 4, say: 'A clean report. The inspector asked if they could keep the pen.' }, lose: { cash: -150, scrutiny: 12, trust: -4, say: 'They looked. They have not stopped describing it.' } } }, note: 'Safer with a healthy herd and clean policies' },
      { label: 'Reschedule to never', fx: { cash: -130, scrutiny: -18, memos: 1 }, say: 'The diary now has no Thursdays in it.' },
    ],
  },
  {
    id: 'coldstore', div: 1, title: 'The cold store is lukewarm',
    when: (S) => S.patties > 55, weight: 2,
    body: 'The compressor failed at some point between Friday and the smell. The stock is, in the engineer\u2019s phrase, "still technically stock".',
    choices: [
      { label: 'Bin half of it', fx: { pattiesPct: -0.5, trust: 2 }, say: 'Binned. The accounts describe it as compost, optimistically.' },
      { label: 'Hire refrigerated lorries', fx: { cash: -100 }, say: 'Four lorries hummed in the yard all night. The stock was saved and the neighbours were not.' },
      { label: 'Sell it before noon', fx: { cash: 130, pattiesPct: -0.4, trust: -6, ext: { illness: 14 }, scrutiny: 6 }, say: 'All sold. Afternoon trade was quiet, then medical.' },
    ],
  },
  {
    id: 'rumour', div: 1, title: 'A rumour, and it is wrong',
    when: (S) => S.q >= 1, weight: 1.2,
    body: 'It is being said that our burgers contain sawdust. They do not. The procurement team has asked, separately, what sawdust costs.',
    choices: [
      { label: 'Publish the laboratory results', fx: { chance: { p: (S) => (S.disease < 25 && !S.pol.cheapFeed ? 0.95 : 0.15), win: { trust: 7, say: 'The results are dull and complete. The public loves it.' }, lose: { trust: -8, scrutiny: 9, say: 'No sawdust was found. The rest of the page was less helpful.' } } }, note: 'Depends on what is actually in them' },
      { label: 'Deny it loudly', fx: { trust: -3, scrutiny: 3 }, say: 'The denial has reached people the rumour had not.' },
      { label: 'Deny it with advertising', fx: { cash: -95, buff: { key: 'demandAdd', val: 0.12, secs: 90, label: 'Sawdust-free campaign' } }, say: 'NOW WITHOUT SAWDUST has tested very well, which is its own finding.' },
    ],
  },

  {
    id: 'payroll', div: 2, title: 'Rounding, in our favour',
    when: (S) => S.pol.cutCorners || S.ext.wages > 80, weight: 3,
    body: 'Payroll has been rounding hours down to the nearest convenient number. The nearest convenient number was, on reflection, some way off.',
    choices: [
      { label: 'Pay it all back', fx: { cash: -150, morale: 18, trust: 3, ext: { wages: -120 } }, say: 'Paid. Several people have framed the slip.' },
      { label: 'Fix it quietly from now on', fx: { cash: -45, morale: 5, scrutiny: 3 }, say: 'Corrected, going forward, in a small typeface.' },
      { label: 'Describe it as a feature', fx: { cash: 80, morale: -14, scrutiny: 8, ext: { wages: 90 } }, say: 'Colleagues have been informed that time is a journey.' },
    ],
  },
  {
    id: 'union', div: 2, title: 'The counter would like a word',
    when: (S) => S.morale < 55, weight: 3,
    body: 'The staff have formed a queue, on the wrong side of the counter. At the front of it is a person with a clipboard and very good attendance.',
    choices: [
      { label: 'Recognise the union', fx: { morale: 14, trust: 3, buff: [{ key: 'overheadAdd', val: 0.5, secs: 0, label: 'Union agreement' }, { key: 'moraleAdd', val: 0.03, secs: 0, label: 'Union agreement' }] }, say: 'Recognised. They were the same people all along.' },
      { label: 'Offer a laminated certificate', fx: { cash: -20, chance: { p: 0.35, win: { morale: 8, say: 'It is, to be fair, a very good certificate.' }, lose: { morale: -8, trust: -2, say: 'The certificates have been returned, folded into birds.' } } } },
      { label: 'Engage specialist consultants', fx: { cash: -170, morale: -12, scrutiny: 7, memos: 1, buff: { key: 'overheadMul', val: 0.95, secs: 0, label: 'Union avoidance' } }, say: 'The clipboard has been restructured. Attendance is now average.' },
    ],
  },
  {
    id: 'columnist', div: 2, title: 'A columnist is coming to lunch',
    when: (S) => S.t > 100, weight: 1.6,
    body: 'The food columnist of a serious newspaper has booked a table. We do not have tables that can be booked. One has been bought.',
    choices: [
      { label: 'Serve what everyone gets', fx: { chance: { p: (S) => (S.morale > 60 && !S.pol.cutCorners ? 0.8 : 0.2), win: { trust: 7, buff: { key: 'demandAdd', val: 0.2, secs: 80, label: 'Good review' }, say: '"I was given lunch," the review begins, and somehow improves from there.' }, lose: { trust: -6, say: '"I was given lunch," the review begins. It is also the kindest line.' } } }, note: 'Good staff make this safer' },
      { label: 'Prepare a special plate', fx: { cash: -60, trust: 4, scrutiny: 4 }, say: 'A glowing review of a burger we do not sell.' },
      { label: 'Invite their editor instead', fx: { cash: -115, scrutiny: -8, memos: 1 }, say: 'The column this week is about gardens.' },
    ],
  },
  {
    id: 'school', div: 2, title: 'The school board is hungry',
    when: (S) => S.q >= 1, weight: 1.6,
    body: 'The county wants a lunch contract for eleven schools. The specification is one page long and most of it is the word "budget".',
    choices: [
      { label: 'Good lunches, at cost', fx: { patties: -22, trust: 9, ext: { deeds: 1 } }, say: 'Eleven schools report that lunch was "fine", the highest grade available.' },
      { label: 'The standard contract', fx: { cash: 150, trust: -2 }, say: 'Delivered to specification. Nobody has asked who wrote the specification.' },
      { label: 'The contract for yesterday\u2019s stock', fx: { cash: 270, scrutiny: 9, ext: { illness: 20 }, later: { id: 'parents', secs: 70 } }, say: 'The children were very quiet afterwards. This was reported as a success.' },
    ],
  },
  {
    id: 'parents', div: 2, chained: true, title: 'A parents\u2019 evening',
    body: 'Several hundred parents have organised an evening. We are the subject, the refreshments, and the evening.',
    choices: [
      { label: 'Attend, and pay the doctors', fx: { cash: -210, trust: -5, scrutiny: -4 }, say: 'You were heard out, which took you by surprise.' },
      { label: 'Send a letter regretting their feelings', fx: { trust: -13, scrutiny: 10 }, say: 'The letter was read aloud, with gestures.' },
      { label: 'Sponsor the evening', fx: { cash: -90, trust: -8, memos: 1 }, say: 'There was a banner. It did not help as much as Marketing had hoped.' },
    ],
  },
  {
    id: 'rival', div: 2, title: 'A rival has lowered its principles',
    when: (S) => S.q >= 1, weight: 1.6,
    body: 'The restaurant across the road is selling lunch for less than it costs. This is either madness or venture capital.',
    choices: [
      { label: 'Match the price for a while', fx: { buff: [{ key: 'priceAdd', val: -1.5, secs: 80, label: 'Price war' }, { key: 'demandAdd', val: 0.3, secs: 80, label: 'Price war' }] }, say: 'Both restaurants are now losing money, with flags.' },
      { label: 'Hold the price and mention quality', fx: { cash: -80, trust: 3, buff: { key: 'demandAdd', val: 0.08, secs: 120, label: 'Quality message' } }, say: 'Quality was mentioned. Research suggests it was noticed.' },
      { label: 'Encourage a rumour about their pickles', fx: { cash: -35, scrutiny: 7, memos: 1, buff: { key: 'demandAdd', val: 0.25, secs: 90, label: 'Pickle affair' } }, say: 'Nobody can now look at the pickles. Ours are the same pickles.' },
    ],
  },
  {
    id: 'wrapper', div: 2, title: 'The question of the wrapper',
    when: (S) => S.q >= 2, weight: 1.2,
    body: 'A burger is eaten in four minutes. Its wrapper is expected to outlive the building. A schoolchild has written to ask why, with diagrams.',
    choices: [
      { label: 'Switch to compostable wrappers', fx: { trust: 5, buff: [{ key: 'overheadAdd', val: 0.35, secs: 0, label: 'Compostable wrappers' }, { key: 'scrutinyAdd', val: -0.006, secs: 0, label: 'Compostable wrappers' }] }, say: 'They dissolve in a month, or in the rain, or in the hand.' },
      { label: 'Print a leaf on the old one', fx: { cash: -20, trust: 3, scrutiny: 6, memos: 1 }, say: 'It is a very good leaf.' },
      { label: 'Remove the wrapper', fx: { trust: -4, buff: { key: 'overheadAdd', val: -0.3, secs: 0, label: 'No wrappers' } }, say: 'Customers are now the packaging.' },
    ],
  },
  {
    id: 'sunday', div: 2, title: 'The Sunday question',
    when: (S) => S.q >= 2, weight: 1.4,
    body: 'We are closed on Sundays, for reasons nobody can find. The board has found the money we do not make on them.',
    choices: [
      { label: 'Open, with the same staff', fx: { morale: -6, buff: [{ key: 'serviceMul', val: 1.1, secs: 0, label: 'Sunday opening' }, { key: 'moraleAdd', val: -0.02, secs: 0, label: 'Sunday opening' }] }, say: 'Sunday has been acquired.' },
      { label: 'Open, with weekend hires', fx: { trust: 1, buff: [{ key: 'serviceMul', val: 1.1, secs: 0, label: 'Weekend team' }, { key: 'overheadAdd', val: 0.55, secs: 0, label: 'Weekend team' }] }, say: 'Fourteen people have a Sunday job and an opinion about yours.' },
      { label: 'Stay closed', fx: { morale: 9, trust: 2, board: 5 }, say: 'The lights were off. Someone from Finance drove past twice.' },
    ],
  },
  {
    id: 'award', div: 2, title: 'Employer of the Year (Regional)',
    when: (S) => S.morale > 68, weight: 1.4,
    body: 'You are nominated. The other nominees are a quarry and a man called Dennis.',
    choices: [
      { label: 'Accept graciously', fx: { cash: -45, trust: 5, morale: 4 }, say: 'You won. Dennis was very good about it.' },
      { label: 'Enter every category', fx: { cash: -110, chance: { p: 0.5, win: { trust: 11, say: 'Nine awards, including Best Quarry.' }, lose: { trust: -4, board: -4, say: 'No awards. The table was very large and very quiet.' } } } },
      { label: 'Give the night off instead', fx: { morale: 11 }, say: 'The staff stayed in and spoke of you neutrally.' },
    ],
  },

  {
    id: 'basket', div: 3, title: 'The bank has sent fruit',
    when: (S) => S.debt > 0, weight: 2.6,
    body: 'The bank has sent a basket of fruit, which it only does when it is thinking about you.',
    choices: [
      { label: 'Take them to lunch and renegotiate', fx: { cash: -90, buff: { key: 'interestMul', val: 0.65, secs: 0, label: 'Better terms' } }, say: 'Interest has been cut by a third. The bank had the lobster.' },
      { label: 'Eat the fruit', fx: { morale: 5 }, say: 'The pears were excellent. The debt is unchanged.' },
      { label: 'Borrow against the basket', fx: { cash: 400, debt: 400, board: 4 }, say: 'Approved before the grapes were finished.' },
    ],
  },
  {
    id: 'consultant', div: 3, title: 'A consultant has arrived, uninvited',
    when: (S) => S.q >= 1, weight: 1.3,
    body: 'A consultant is in reception with sixty slides. Slide one is a photograph of a mountain. Reception has already been restructured.',
    choices: [
      { label: 'Pay for all sixty', fx: { cash: -170, morale: -4, buff: { key: 'lineMul', val: 1.07, secs: 0, label: 'Sixty slides' } }, say: 'Slide forty-one was useful. Factory output is up 7%.' },
      { label: 'Pay for them to stop', fx: { cash: -55, morale: 6 }, say: 'They stopped. It is the first recommendation the staff have supported.' },
      { label: 'Have them advise the board instead', fx: { board: -18, buff: { key: 'overheadAdd', val: 0.35, secs: 0, label: 'The consultant' } }, say: 'The board has been shown the mountain. The consultant has been shown a desk.' },
    ],
  },
  {
    id: 'nephew', div: 3, title: 'The chair has a nephew',
    when: (S) => S.q >= 1, weight: 1.3,
    body: 'The nephew is twenty-four, has a degree in leadership, and has never knowingly been led.',
    choices: [
      { label: 'Give him an office', fx: { board: -22, buff: { key: 'overheadAdd', val: 0.4, secs: 0, label: 'The nephew' } }, say: 'He is Vice President of Direction. He has asked which one.' },
      { label: 'Put him on the counter', fx: { board: -6, chance: { p: 0.45, win: { morale: 14, say: 'He is very good at it. Nobody is more surprised than his uncle.' }, lose: { morale: -8, say: 'He has introduced the fryer to the concept of synergy. It is out of service.' } } } },
      { label: 'Decline', fx: { board: 13, morale: 6 }, say: 'The chair said he understood, and wrote something down.' },
    ],
  },
  {
    id: 'shareholder', div: 3, title: 'A shareholder has read the report',
    when: (S) => S.board > 38, weight: 2.4,
    body: 'All of it. Including the notes. They have turned up with questions, in an order that suggests they already have the answers.',
    choices: [
      { label: 'Meet them', fx: { board: -10, scrutiny: 4 }, say: 'They were reasonable, which nobody had prepared for.' },
      { label: 'Buy their shares', fx: { cash: -230, board: -30 }, say: 'They have sold up and taken their reading glasses.' },
      { label: 'Seat them by the kitchen', fx: { board: 5, chance: { p: 0.4, win: { morale: 6, trust: 2, say: 'They liked the kitchen. They have asked to be left there.' }, lose: { scrutiny: 7, say: 'From the kitchen, it turns out, one can see everything.' } } } },
    ],
  },
  {
    id: 'crew', div: 3, title: 'A documentary crew',
    when: (S) => S.scrutiny > 28, weight: 2.2,
    body: 'They are making a film about food. The working title is "Why". They would like to follow a burger from beginning to end and have asked where we would like them to stop.',
    choices: [
      { label: 'Open every door', fx: { chance: { p: (S) => Math.max(0.1, Math.min(0.9, S.trust / 100 - (S.disease > 35 ? 0.2 : 0) - POL_COUNT(S) * 0.12 + 0.1)), win: { trust: 9, scrutiny: -12, say: 'The film is warm, slow and mostly about a gate.' }, lose: { trust: -9, scrutiny: 6, say: 'They found the end of the burger, and kept filming.' } } }, note: 'Safer with fewer red policies' },
      { label: 'Provide our own footage', fx: { cash: -125, scrutiny: -7, later: { id: 'premiere', secs: 100 } }, say: 'We sent nine hours of sunrise.' },
      { label: 'Sue, politely', fx: { cash: -180, scrutiny: 10, trust: -4, board: -8 }, say: 'The board felt very alive during the hearing.' },
    ],
  },
  {
    id: 'premiere', div: 3, chained: true, title: 'The premiere',
    body: 'The film is out. Your nine hours of sunrise appear in it, uncut, behind the closing statistics.',
    choices: [
      { label: 'Fund whatever the statistics suggest', fx: { cash: -160, trust: 7, scrutiny: -8 }, say: 'Funded. The director has described you as "a twist".' },
      { label: 'Request an award for cinematography', fx: { trust: -5, scrutiny: 4, chance: { p: 0.3, win: { board: -10, say: 'You won. The sunrise thanked its agent.' }, lose: { say: 'The jury did not reply, at length.' } } } },
    ],
  },
  {
    id: 'pension', div: 3, title: 'There is money in the pension fund',
    when: (S) => S.cash < 420 || S.board > 45, weight: 2.4,
    body: 'The finance director has discovered that the pension fund is full of money that nobody is using until they are old.',
    choices: [
      { label: 'Leave it alone', fx: { board: 5, morale: 4 }, say: 'The finance director has been shown the word "fiduciary".' },
      { label: 'Borrow it for a moment', fx: { cash: 420, ext: { wages: 420 }, later: { id: 'pensioners', secs: 130 } }, say: 'Borrowed. The fund now contains a note.' },
      { label: 'Match everyone\u2019s contributions', fx: { cash: -150, morale: 20, trust: 3, ext: { deeds: 1 } }, say: 'The staff have asked what is wrong.' },
    ],
  },
  {
    id: 'pensioners', div: 3, chained: true, title: 'The retired would like a word',
    body: 'Six former employees have come to collect. They have brought sandwiches, folding chairs and all the time in the world.',
    choices: [
      { label: 'Put the money back, with interest', fx: { cash: -480, morale: 6, ext: { wages: -420 } }, say: 'Returned. They stayed to finish the sandwiches.' },
      { label: 'Explain the note', fx: { trust: -11, scrutiny: 14, morale: -12 }, say: 'You explained it for an hour. They have asked for it in writing, and then for the writing.' },
    ],
  },
  {
    id: 'intern', div: 3, title: 'The intern has found the spreadsheet',
    when: (S) => S.pol.books || S.ext.fraud > 40, weight: 3,
    body: 'Specifically the tab called "real". The intern has a question, and is asking it in the open-plan area.',
    choices: [
      { label: 'Correct the books', fx: { board: 12, scrutiny: -8, trust: 3, off: ['books'], ext: { fraud: -30 } }, say: 'Corrected. The tab called "real" is now the only one.' },
      { label: 'Appoint a Director of Not Looking', fx: { cash: -110, memos: 1 }, say: 'The intern has a parking space. They have not looked at it.' },
      { label: 'Explain that it is modern art', fx: { chance: { p: 0.45, win: { say: 'The intern nodded slowly and moved to Marketing.' }, lose: { scrutiny: 18, board: 6, say: 'The intern\u2019s mother is an art critic. And an auditor.' } } } },
    ],
  },
  {
    id: 'supplier', div: 3, title: 'A supplier, in person',
    when: (S) => S.arrears > 90, weight: 3.4,
    body: 'The onion supplier has come to reception to enquire after his invoice. He has brought a chair and, it appears, the onions.',
    choices: [
      { label: 'Pay every outstanding invoice', fx: { payArrears: 1, trust: 4, scrutiny: -6 }, say: 'Paid in full. He wept, though it may have been the onions.', note: 'Settles all unpaid invoices' },
      { label: 'Offer vouchers', fx: { trust: -4, patties: -8 }, say: 'He now has forty lunches and a mortgage.' },
      { label: 'Move reception', fx: { cash: -25, scrutiny: 9 }, say: 'Reception is on the third floor. There is no second floor any more, for a reason.' },
    ],
  },
  {
    id: 'pagefour', div: 3, title: 'Page four',
    when: (S) => S.memos > 0, weight: 3,
    body: 'A journalist has pages one to three of a memo and would like to discuss page four. The first three are not flattering. The fourth has a diagram.',
    choices: [
      { label: 'Publish it ourselves', fx: { trust: -6, scrutiny: -12, clearMemos: 1 }, say: 'Published on a Friday, with an apology and a better diagram.' },
      { label: 'Buy a great deal of advertising', fx: { cash: -190, scrutiny: -4 }, say: 'The newspaper is very full this week. The memo is still in the drawer.' },
      { label: 'Deny that pages have numbers', fx: { chance: { p: 0.4, win: { say: 'The journalist has gone away to think about numbers.' }, lose: { trust: -12, scrutiny: 15, clearMemos: 1, say: 'Page four is now page one.' } } } },
    ],
  },
  {
    id: 'charity', div: 3, title: 'A run, for charity',
    when: (S) => S.q >= 1 && S.cash > 300, weight: 1,
    body: 'The hospital is holding a fun run and needs a sponsor. The hospital has asked, delicately, that we not provide the catering.',
    choices: [
      { label: 'Sponsor it, without a logo', fx: { cash: -130, trust: 7, scrutiny: -5, ext: { deeds: 1 } }, say: 'Nobody knows it was us. Marketing has asked for a moment alone.' },
      { label: 'Sponsor it, with a large logo', fx: { cash: -130, trust: 3, buff: { key: 'demandAdd', val: 0.15, secs: 100, label: 'Fun run' } }, say: 'Runners reported that the finish line was behind the logo.' },
      { label: 'Send good wishes', fx: { trust: -2 }, say: 'The wishes were received and could not be banked.' },
    ],
  },
];

function POL_COUNT(S) {
  let n = 0;
  for (const k in S.pol) if (S.pol[k]) n++;
  return n;
}

export const DILEMMA_BY_ID = Object.fromEntries(DILEMMAS.map((d) => [d.id, d]));

// Ambient incidents. Checked in order against one roll of the seeded generator, like the original.
export const AMBIENT = [
  { id: 'leak', bad: true, p: (S) => (S.memos > 0 ? Math.min(0.5, 0.1 + S.memos * 0.09) : 0), fx: (S) => ({ trust: -(7 + S.memos * 4), scrutiny: 16 + S.memos * 3, clearMemos: 1 }), cause: 'memo', text: 'A leaked memo exposes what was in the drawer.' },
  { id: 'audit', bad: true, p: (S) => (S.ext.fraud > 60 && S.pol.books ? Math.min(0.4, S.ext.fraud / 600) : 0), fx: (S) => ({ cash: -Math.round(120 + Math.max(0, S.cash) * 0.12), trust: -9, scrutiny: 14, board: 18, off: ['books'] }), raw: true, cause: 'audit', text: 'Auditors restate the accounts. The board discovers what profit was.' },
  { id: 'injury', bad: true, p: (S) => (S.pol.guards ? 0.35 : 0), fx: () => ({ morale: -10, scrutiny: 8, trust: -3, cash: -60, ext: { injuries: 1 } }), cause: 'injury', text: 'An injury on the line. The guards were in a cupboard.' },
  { id: 'blockade', bad: true, p: (S) => (S.scrutiny > 40 ? 0.28 : 0), fx: () => ({ cash: -80, trust: -3 }), cause: 'activists', text: 'Activists block a delivery.' },
  { id: 'dry', p: () => 0.14, fx: () => ({ feed: -22, soil: -4 }), cause: 'incident', text: 'A dry spell. No weather exception in the forecast.' },
  { id: 'walkout', bad: true, p: (S) => (S.morale < 45 ? 0.3 : 0.08), fx: () => ({ morale: -7, buff: { key: 'serviceMul', val: 0.7, secs: 20, label: 'Walkout' } }), cause: 'incident', text: 'A staff walkout slows the counter.' },
  { id: 'column', p: (S) => (S.trust > 55 ? 0.22 : 0.06), fx: () => ({ buff: { key: 'demandAdd', val: 0.2, secs: 30, label: 'Newspaper column' } }), cause: 'incident', text: 'A food columnist creates 30 seconds of extra demand.' },
  { id: 'cough', p: (S) => (S.cattle > 30 ? 0.2 : 0.06), fx: () => ({ disease: 12 }), cause: 'incident', text: 'Something is going round the herd.' },
  { id: 'coach', p: (S) => (S.patties >= 6 ? 0.14 : 0), fx: () => ({ cash: 70, patties: -6 }), cause: 'incident', text: 'A coach party stops for lunch and pays in exact change.' },
  { id: 'quiet', p: () => 1, fx: () => ({ trust: 2 }), cause: 'news', text: 'A quiet news cycle. The public forgets a little.' },
];
