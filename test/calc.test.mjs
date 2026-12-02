import { test } from 'node:test';
import assert from 'node:assert/strict';
import { splitAmount, makeEntry, balances, canSpend, monthlyInterest, goalProgress } from '../js/calc.js';

const near = (a, b, tol = 0.005) => assert.ok(Math.abs(a - b) <= tol, `expected ${b}, got ${a}`);
const AVA = { spend: 50, save: 40, give: 10 };
const LIAM = { spend: 40, save: 50, give: 10 };

test('10 allowance split 50/40/10 is 5 spend, 4 save, 1 give', () => {
  assert.deepEqual(splitAmount(10, AVA), { spend: 5, save: 4, give: 1 });
});

test('interest of 5% on 100 takes the Save jar to 105', () => {
  // 100 x 5 / 100 = 5; 100 + 5 = 105
  near(100 + monthlyInterest(100, 5), 105);
});

test('a split that does not divide evenly still adds up to the cent', () => {
  // 10 / 3 = 3.333...; the extra cent goes to the first jar: 3.34 + 3.33 + 3.33 = 10.00
  const s = splitAmount(10, { spend: 1, save: 1, give: 1 });
  assert.deepEqual(s, { spend: 3.34, save: 3.33, give: 3.33 });
  near(s.spend + s.save + s.give, 10, 1e-9);
});

test('balances sum the ledger for each kid', () => {
  // Ava (50/40/10): allowance 10, 10, 10 -> 5/4/1 each; chore 12 -> 6/4.80/1.20;
  // gift 20 -> 10/8/2; spent 3.50 from Spend. Spend 5+5+5+6+10-3.5 = 27.50, save 4+4+4+4.8+8 = 24.80, give 1+1+1+1.2+2 = 6.20
  const ava = SPLIT_LEDGER();
  const a = balances(ava, 0);
  near(a.spend, 27.5, 1e-9);
  near(a.save, 24.8, 1e-9);
  near(a.give, 6.2, 1e-9);
  // Liam (40/50/10): allowance 8 x3 -> 3.20/4/0.80 each; chore 15 -> 6/7.50/1.50; spent 6 from Spend.
  // Spend 3.20 x3 + 6 - 6 = 9.60, save 4 x3 + 7.50 = 19.50, give 0.80 x3 + 1.50 = 3.90
  const liam = balances(ava, 1);
  near(liam.spend, 9.6, 1e-9);
  near(liam.save, 19.5, 1e-9);
  near(liam.give, 3.9, 1e-9);
});

test('spending cannot take the Spend jar below zero, and empty history is zero', () => {
  // Spend jar holds 3.00; asking for 10 is refused, asking for 3 is allowed
  assert.equal(canSpend(3, 10), false);
  assert.equal(canSpend(3, 3), true);
  assert.equal(canSpend(3, 0), false);
  assert.deepEqual(balances([], 0), { spend: 0, save: 0, give: 0 });
  const spend = makeEntry({ kid: 0, type: 'spend', date: '2026-11-21', amount: 3.5 }, AVA);
  assert.equal(spend.change.spend, -3.5);
  assert.equal(spend.change.save, 0);
});

test('goal progress is capped at 100% and zero for a goal of zero', () => {
  near(goalProgress(42.5, 85), 0.5, 1e-9);
  assert.equal(goalProgress(100, 85), 1);
  assert.equal(goalProgress(5, 0), 0);
  near(goalProgress(19.5, 120), 0.1625, 1e-9);
});

// Sample ledger used by the page: two allowances, chores, a gift and one spend for Ava; Liam similar.
function SPLIT_LEDGER() {
  const entries = [
    makeEntry({ kid: 0, type: 'allowance', date: '2026-11-07', amount: 10 }, AVA),
    makeEntry({ kid: 0, type: 'allowance', date: '2026-11-14', amount: 10 }, AVA),
    makeEntry({ kid: 0, type: 'chore', date: '2026-11-15', amount: 12 }, AVA),
    makeEntry({ kid: 0, type: 'spend', date: '2026-11-21', amount: 3.5 }, AVA),
    makeEntry({ kid: 0, type: 'allowance', date: '2026-11-28', amount: 10 }, AVA),
    makeEntry({ kid: 0, type: 'gift', date: '2026-11-30', amount: 20 }, AVA),
    makeEntry({ kid: 1, type: 'allowance', date: '2026-11-07', amount: 8 }, LIAM),
    makeEntry({ kid: 1, type: 'allowance', date: '2026-11-14', amount: 8 }, LIAM),
    makeEntry({ kid: 1, type: 'chore', date: '2026-11-21', amount: 15 }, LIAM),
    makeEntry({ kid: 1, type: 'allowance', date: '2026-11-28', amount: 8 }, LIAM),
    makeEntry({ kid: 1, type: 'spend', date: '2026-11-29', amount: 6 }, LIAM),
  ];
  return entries;
}
