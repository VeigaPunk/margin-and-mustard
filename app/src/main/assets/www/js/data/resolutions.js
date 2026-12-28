// Board resolutions: one of three is chosen after every quarterly review. All are permanent.
// Keys ending in "Mul" multiply; every other key adds. Per-second values are noted in the text as per day (4s).

export const RESOLUTIONS = [
  { id: 'integration', name: 'Vertical Integration', pro: 'Factory output +15%', con: 'Running costs +6%', why: 'The Land will report to the Factory, which will report to lunch.', mod: { lineMul: 1.15, overheadMul: 1.06 } },
  { id: 'freshair', name: 'Fresh Air Charter', pro: 'Breeding +30%', con: 'Feed yield −8%', why: 'The herd is to be allowed outside. Outside is to be made available.', mod: { breedMul: 1.3, feedMul: 0.92 } },
  { id: 'casual', name: 'Casual Staffing', pro: 'Running costs −12%', con: 'Morale drains faster', why: 'Everyone is now a freelance colleague.', mod: { overheadMul: 0.88, moraleAdd: -0.03 } },
  { id: 'livingwage', name: 'Living Wage Pledge', pro: 'Morale drain eased, trust grows', con: '+$0.90 per second in wages', why: 'Carried by one vote. The chair has asked whose.', mod: { moraleAdd: 0.045, trustAdd: 0.012, overheadAdd: 0.9 } },
  { id: 'premium', name: 'Premium Positioning', pro: '+$1.40 per burger', con: 'Demand −10%', why: 'The same burger, described at greater length.', mod: { priceAdd: 1.4, demandMul: 0.9 } },
  { id: 'volume', name: 'Volume Doctrine', pro: 'Demand +18%', con: '−$0.70 per burger', why: 'We lose a little on each one and intend to make it up in number.', mod: { demandMul: 1.18, priceAdd: -0.7 } },
  { id: 'transparency', name: 'Radical Transparency', pro: 'Scrutiny fades faster', con: 'Red policies draw 40% more scrutiny', why: 'The windows will be cleaned. Please behave as though they had been.', mod: { scrutinyAdd: -0.022, dirtyMul: 1.4 } },
  { id: 'opacity', name: 'Strategic Opacity', pro: 'Red policies draw 35% less scrutiny', con: 'Trust slowly leaks', why: 'All questions will be answered by the question department.', mod: { dirtyMul: 0.65, trustAdd: -0.014 } },
  { id: 'longterm', name: 'Long-Term Thinking', pro: 'Profit target −10%', con: 'Quarterly bonuses halved', why: 'The board defines long-term as after lunch.', mod: { targetMul: 0.9, bonusMul: 0.5 } },
  { id: 'stretch', name: 'Stretch Targets', pro: 'Quarterly bonuses doubled', con: 'Profit target +8%', why: 'A target is only a floor that has been given ambition.', mod: { bonusMul: 2, targetMul: 1.08 } },
  { id: 'frugality', name: 'Culture of Frugality', pro: 'Day orders 15% cheaper', con: 'Morale drains faster', why: 'Pens are now a personal responsibility.', mod: { actionCostMul: 0.85, moraleAdd: -0.018 } },
  { id: 'capex', name: 'Capital Discipline', pro: 'Capital works 18% cheaper', con: 'Day orders 10% dearer', why: 'Spend on buildings. Buildings do not ask for anything.', mod: { upgradeCostMul: 0.82, actionCostMul: 1.1 } },
  { id: 'monoculture', name: 'Monoculture Initiative', pro: 'Feed yield +22%', con: 'Soil wears out 80% faster', why: 'One crop, one vision, one season left in it.', mod: { feedMul: 1.22, soilDecayMul: 1.8 } },
  { id: 'fallow', name: 'Fallow Rotation', pro: 'Soil wears out 45% slower', con: 'Feed yield −6%', why: 'A field will be doing nothing at any given time. The board is concerned it will catch on.', mod: { soilDecayMul: 0.55, feedMul: 0.94 } },
  { id: 'quarantine', name: 'Standing Quarantine', pro: 'Disease fades faster', con: 'Factory output −5%', why: 'All visitors must be clean. All cattle must be visitors.', mod: { diseaseAdd: -0.05, lineMul: 0.95 } },
  { id: 'lobby', name: 'Friends of the Regulator', pro: 'All scrutiny gains −20%', con: '+$0.70 per second in lunches', why: 'Nothing improper. Merely frequent.', mod: { scrutinyMul: 0.8, overheadAdd: 0.7 } },
  { id: 'fastlane', name: 'Drive-Up Window', pro: 'Service speed +16%', con: 'Trust slowly leaks', why: 'Customers may now regret lunch without leaving the vehicle.', mod: { serviceMul: 1.16, trustAdd: -0.01 } },
  { id: 'loyalty', name: 'Loyalty Card', pro: 'Demand +0.18 per second', con: '−$0.35 per burger', why: 'The tenth burger is free. The first nine have been informed.', mod: { demandAdd: 0.18, priceAdd: -0.35 } },
  { id: 'patient', name: 'Patient Capital', pro: 'Board pressure builds 22% slower', con: 'Capital works 8% dearer', why: 'The money will wait. It will simply do so in the room.', mod: { boardMul: 0.78, upgradeCostMul: 1.08 } },
  { id: 'activist', name: 'Activist Investor', pro: 'Running costs −14%', con: 'Board pressure builds 25% faster', why: 'They own four percent and speak for the other ninety-six.', mod: { overheadMul: 0.86, boardMul: 1.25 } },
  { id: 'refinance', name: 'Grand Refinancing', pro: 'Interest halved', con: 'Scrutiny slowly rises', why: 'The debt has been moved to a sunnier jurisdiction.', mod: { interestMul: 0.5, scrutinyAdd: 0.008 } },
  { id: 'coop', name: 'Farmers\u2019 Cooperative', pro: 'Cattle cost 30% less', con: '+$0.45 per second in dues', why: 'We join the neighbours, having run out of ways to buy them.', mod: { cattleCostMul: 0.7, overheadAdd: 0.45 } },
  { id: 'automation', name: 'Counter Automation', pro: 'Service speed +12%, costs −4%', con: 'Morale drains faster', why: 'The machine says "enjoy". It has been told what that means.', mod: { serviceMul: 1.12, overheadMul: 0.96, moraleAdd: -0.022 } },
  { id: 'ombuds', name: 'Public Ombudsman', pro: 'Trust grows', con: 'Board pressure builds 10% faster', why: 'An independent voice, with a desk near the lifts.', mod: { trustAdd: 0.024, boardMul: 1.1 } },
];

export const RESOLUTION_BY_ID = Object.fromEntries(RESOLUTIONS.map((r) => [r.id, r]));
