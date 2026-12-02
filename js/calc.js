// Money jar math for Kids Money Jars. Pure: no DOM, unit-tested in Node.
// Every entry is a ledger line that records what it did to each jar, so balances are just sums.
import { round2, splitCents, clamp } from './fin.js';

export const JARS = ['spend', 'save', 'give'];

const nonNeg = (x) => Math.max(0, Number(x) || 0);
const zeroJars = () => ({ spend: 0, save: 0, give: 0 });

/** Split an amount across the jars by percentage weights, to the cent. The parts always add up to the amount. */
export function splitAmount(amount, split) {
  const parts = splitCents(nonNeg(amount), JARS.map((j) => nonNeg(split?.[j])));
  return Object.fromEntries(JARS.map((j, i) => [j, parts[i]]));
}

/**
 * One ledger line. Money in (allowance, chores, gifts) is split by the kid's percentages.
 * Spending takes money out of the Spend jar only. Interest goes to the Save jar.
 */
export function makeEntry({ kid, type, date, amount, note = '' }, split) {
  const value = round2(nonNeg(amount));
  let change;
  if (type === 'spend') change = { ...zeroJars(), spend: -value };
  else if (type === 'interest') change = { ...zeroJars(), save: value };
  else change = splitAmount(value, split);
  return { kid, type, date, note: String(note).trim(), amount: value, change };
}

/** Current jar balances for one kid, summed from the ledger. */
export function balances(entries, kid) {
  const out = zeroJars();
  for (const e of entries || []) {
    if (e.kid !== kid) continue;
    for (const j of JARS) out[j] += e.change[j] || 0;
  }
  for (const j of JARS) out[j] = round2(out[j]);
  return out;
}

/** Can this amount come out of the Spend jar? Zero or negative amounts never can. */
export function canSpend(balance, amount) {
  const a = round2(nonNeg(amount));
  return a > 0 && a <= round2(balance);
}

/** Monthly parent interest on the Save jar. The rate is a percent per month. */
export function monthlyInterest(saveBalance, ratePct) {
  return round2((nonNeg(saveBalance) * nonNeg(ratePct)) / 100);
}

/** Share of a savings goal reached, from 0 to 1. A goal of zero or less counts as 0. */
export function goalProgress(saved, target) {
  return target > 0 ? clamp(nonNeg(saved) / target, 0, 1) : 0;
}
