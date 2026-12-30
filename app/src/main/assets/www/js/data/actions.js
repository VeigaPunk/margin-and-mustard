// Day orders (repeatable), capital works (permanent, levelled) and red policies (toggles).
// `surge` raises the price each time an order is repeated inside one quarter; it resets at the review.

export const ACTIONS = {
  sow: { div: 0, icon: 'wheat', name: 'Sow & restore', cost: 35, desc: '+35 feed, soil +12.', log: 'Fields restored and planted.' },
  cattle: { div: 0, icon: 'cow', name: 'Buy 8 cattle', cost: 110, desc: 'A replenished herd feeds your factory.', log: 'Eight cattle delivered.' },
  sell: { div: 0, icon: 'gate', name: 'Sell 6 cattle', cost: 0, gain: 60, desc: 'Quick cash. The herd takes it personally.', log: 'Six cattle sold on. They were not consulted.' },
  hedge: { div: 0, icon: 'tree', name: 'Plant hedgerows', cost: 120, surge: 0.35, desc: 'Soil +25, trust +4, scrutiny −8. Attracts birds, who are witnesses.', log: 'Hedgerows planted. Something is already living in them.' },

  rush: { div: 1, icon: 'burger', name: 'Rush 6 patties', cost: 0, desc: 'Uses 3 cattle and 4 feed, right now.', log: 'Six patties rushed to the line.' },
  vet: { div: 1, icon: 'syringe', name: 'Veterinary visit', cost: 80, surge: 0.2, desc: 'Disease −45, trust +3.', log: 'Veterinary checks complete.' },
  scrub: { div: 1, icon: 'broom', name: 'Deep clean', cost: 95, surge: 0.25, desc: 'Disease −20, scrutiny −10. Line runs at half speed for 15s.', log: 'The factory has been cleaned, including the parts in the brochure.' },
  outsource: { div: 1, icon: 'crate', name: 'Buy in patties', cost: 90, desc: '+16 patties made by somebody else. Trust −1.', log: 'Sixteen patties bought in. Provenance: a van.' },

  train: { div: 2, icon: 'people', name: 'Staff training', cost: 90, surge: 0.15, desc: 'Morale +25, so the counter moves faster.', log: 'Staff given time to learn.' },
  promo: { div: 2, icon: 'ticket', name: 'Local promotion', cost: 65, surge: 0.15, desc: '+0.25 demand for two minutes.', log: 'Local advertising placed.' },
  tours: { div: 2, icon: 'eye', name: 'Open kitchen day', cost: 75, surge: 0.45, desc: 'Trust +6, scrutiny −6. Backfires if morale or herd health is poor.', log: 'The kitchen was opened to the public.' },
  feast: { div: 2, icon: 'plate', name: 'Free lunch', cost: 0, surge: 0, desc: 'Hand out 20 patties. Trust +4, morale +3. Once per quarter.', log: 'There was, briefly, such a thing as a free lunch.' },

  grant: { div: 3, icon: 'hands', name: 'Community grant', cost: 140, surge: 0.4, desc: 'Scrutiny −22, trust +8.', log: 'Community grant announced.' },
  campaign: { div: 3, icon: 'megaphone', name: 'National campaign', cost: 220, surge: 0.25, desc: '+0.5 demand for three minutes.', log: 'National campaign begins.' },
  dividend: { div: 3, icon: 'coins', name: 'Special dividend', cost: 260, surge: 0.5, desc: 'Board pressure −28. Nothing else happens.', log: 'A special dividend was paid. The board felt it.' },
  loan: { div: 3, icon: 'bank', name: 'Emergency credit', cost: 0, gain: 500, desc: 'Costs $1.50 per second in interest. Once per quarter.', log: 'Credit approved. Interest starts immediately.' },
  repay: { div: 3, icon: 'receipt', name: 'Repay $250 of debt', cost: 250, flat: true, desc: 'The bank will act surprised.', log: 'Debt reduced by $250. The bank sends its regrets.' },
  bribe: { div: 3, icon: 'envelope', name: 'Influence inspector', cost: 160, surge: 0.25, dirty: true, desc: 'Scrutiny −32. Creates one memo that must never leave the room.', log: 'Inspector sufficiently influenced.' },
};

export const UPGRADES = {
  irrigation: { div: 0, icon: 'drop', name: 'Irrigation', cost: 240, step: 1.42, upkeep: 0.10, desc: '+0.5 feed per second.', per: 'feed' },
  pasture: { div: 0, icon: 'barn', name: 'Pasture & barns', cost: 220, step: 1.42, upkeep: 0.14, desc: 'Faster breeding, room for 12 more cattle.' },
  stewardship: { div: 0, icon: 'leaf', name: 'Soil stewardship', cost: 180, step: 1.38, upkeep: 0.06, clean: true, desc: 'Soil lasts longer. Trust slowly grows. So does everything else.' },

  line: { div: 1, icon: 'cog', name: 'Production line', cost: 300, step: 1.42, upkeep: 0.22, desc: '+0.28 patties per second.' },
  cold: { div: 1, icon: 'flake', name: 'Cold store', cost: 200, step: 1.4, upkeep: 0.10, desc: '+50 storage, less spoilage, and spare patties go wholesale.' },
  lab: { div: 1, icon: 'flask', name: 'Inspection lab', cost: 210, step: 1.4, upkeep: 0.10, clean: true, desc: 'Disease fades faster and outbreaks hurt less. Scrutiny eases.' },

  kitchen: { div: 2, icon: 'pan', name: 'Kitchen', cost: 280, step: 1.42, upkeep: 0.20, desc: '+0.32 service per second.' },
  menu: { div: 2, icon: 'menu', name: 'Menu development', cost: 230, step: 1.42, upkeep: 0.08, desc: '+$0.45 per burger, +0.06 demand.' },
  welfare: { div: 2, icon: 'heart', name: 'Staff welfare', cost: 190, step: 1.38, upkeep: 0.14, clean: true, desc: 'Morale drains slower. At full level it stops draining.' },

  brand: { div: 3, icon: 'star', name: 'Brand department', cost: 260, step: 1.42, upkeep: 0.16, desc: '+0.2 demand per second, permanently.' },
  compliance: { div: 3, icon: 'shield', name: 'Compliance office', cost: 220, step: 1.4, upkeep: 0.14, clean: true, desc: 'Scrutiny fades faster. Someone reads the rules.' },
  relations: { div: 3, icon: 'handshake', name: 'Investor relations', cost: 210, step: 1.4, upkeep: 0.12, desc: 'Board pressure builds 12% slower per level.' },
};
export const UPGRADE_MAX = 5;

export const POLICIES = {
  clearing: {
    div: 0, icon: 'axe', name: 'Clear protected land',
    up: '+70% feed yield', down: 'Soil wears out 80% faster. Scrutiny climbs. The trees do not come back.',
    onLog: 'Protected land clearing authorized.', offLog: 'Protected land clearing suspended.',
    scrutiny: 0.085, cause: 'clearing',
  },
  aquifer: {
    div: 0, icon: 'pump', name: 'Drain the aquifer',
    up: '+35% feed yield', down: 'Soil collapses five times faster. Scrutiny climbs.',
    onLog: 'Aquifer drainage authorized. Water is free if nobody asks.', offLog: 'Aquifer drainage suspended.',
    scrutiny: 0.04, cause: 'aquifer',
  },
  cheapFeed: {
    div: 1, icon: 'barrel', name: 'Use questionable feed',
    up: '+60% factory output', down: 'Disease spreads. Outbreaks cull the herd.',
    onLog: 'Questionable feed authorized.', offLog: 'Questionable feed suspended.',
    scrutiny: 0.06, cause: 'cheapFeed',
  },
  guards: {
    div: 1, icon: 'gear', name: 'Remove safety guards',
    up: '+30% factory output', down: 'Morale falls. Injuries, one at a time.',
    onLog: 'Safety guards removed. The line feels lighter.', offLog: 'Safety guards refitted.',
    scrutiny: 0.045, cause: 'guards',
  },
  cutCorners: {
    div: 2, icon: 'scissors', name: 'Cut pay & portions',
    up: '+$3 margin per burger', down: 'Morale and trust fall quickly. Wages withheld are noted.',
    onLog: 'Pay and portion cuts authorized.', offLog: 'Pay and portion cuts suspended.',
    scrutiny: 0.065, cause: 'cutCorners',
  },
  surge: {
    div: 2, icon: 'tag', name: 'Hunger-based pricing',
    up: '+$2 per burger', down: 'Trust erodes steadily, and in public.',
    onLog: 'Hunger-based pricing authorized. The hungrier they are, the more it costs.', offLog: 'Hunger-based pricing suspended.',
    scrutiny: 0.02, trust: -0.055, cause: 'surge',
  },
  books: {
    div: 3, icon: 'book', name: 'Creative accounting',
    up: 'Board sees 40% more profit', down: 'Every minute adds audit risk.',
    onLog: 'Creative accounting authorized. The numbers have been encouraged.', offLog: 'Creative accounting suspended.',
    scrutiny: 0.03, cause: 'books',
  },
  latePay: {
    div: 3, icon: 'calendar', name: 'Pay suppliers never',
    up: 'Running costs −35%', down: 'Unpaid invoices pile up and fall due when you stop.',
    onLog: 'Supplier payments deferred. Terms are now emotional.', offLog: 'Supplier payments resumed. The invoices have arrived.',
    scrutiny: 0.035, cause: 'latePay',
  },
};

export const POLICY_IDS = Object.keys(POLICIES);
export const UPGRADE_IDS = Object.keys(UPGRADES);
export const ACTION_IDS = Object.keys(ACTIONS);
