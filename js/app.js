// UI wiring for Kids Money Jars.
import { $, money, pct, readForm, writeForm, onInput, kpis, table, progress, store, ready, h } from './ui.js';
import { barChart } from './chart.js';
import { JARS, makeEntry, balances, canSpend, monthlyInterest, goalProgress } from './calc.js';
import { fmtDate } from './fin.js';

const LABEL = { allowance: 'Allowance', chore: 'Chore earnings', gift: 'Gift money', spend: 'Spent', interest: 'Interest' };
const DEFAULT_KIDS = [
  { split: { spend: 50, save: 40, give: 10 } },
  { split: { spend: 40, save: 50, give: 10 } },
];
// Sample history, matching the form defaults. Each line is [kid, type, date, amount, note].
const SAMPLE = [
  [0, 'allowance', '2026-11-07', 10, 'Weekly allowance'],
  [0, 'allowance', '2026-11-14', 10, 'Weekly allowance'],
  [0, 'chore', '2026-11-15', 12, 'Shovelled the driveway'],
  [0, 'spend', '2026-11-21', 3.5, 'Hot chocolate after skating'],
  [0, 'allowance', '2026-11-28', 10, 'Weekly allowance'],
  [0, 'gift', '2026-11-30', 20, 'Birthday money from Grandma'],
  [1, 'allowance', '2026-11-07', 8, 'Weekly allowance'],
  [1, 'allowance', '2026-11-14', 8, 'Weekly allowance'],
  [1, 'chore', '2026-11-21', 15, 'Raked leaves next door'],
  [1, 'allowance', '2026-11-28', 8, 'Weekly allowance'],
  [1, 'spend', '2026-11-29', 6, 'Hockey card pack'],
];
const sampleLedger = () => SAMPLE.map(([kid, type, date, amount, note]) =>
  makeEntry({ kid, type, date, amount, note }, DEFAULT_KIDS[kid].split));

const saved = store('kids-money-jars');
const stored = saved.get({});
let ledger = stored.ledger || sampleLedger();
if (stored.form) writeForm($('#inputs'), stored.form);

const today = () => fmtDate(new Date());

function kidsFrom(v) {
  return [0, 1].map((i) => ({
    name: String(v[`k${i}_name`] || '').trim() || ['First kid', 'Second kid'][i],
    avatar: String(v[`k${i}_avatar`] || '').trim(),
    allowance: v[`k${i}_allowance`],
    split: { spend: v[`k${i}_spend`], save: v[`k${i}_save`], give: v[`k${i}_give`] },
    goal: String(v[`k${i}_goal`] || '').trim(),
    target: v[`k${i}_target`],
  }));
}

function render() {
  const v = readForm($('#inputs'));
  const kids = kidsFrom(v);
  saved.set({ ledger, form: v });
  [...$('#entry select[name=kid]').options].forEach((o, i) => { o.textContent = `${kids[i].avatar} ${kids[i].name}`; });

  const bal = kids.map((_, i) => balances(ledger, i));
  const total = (j) => bal.reduce((t, b) => t + b[j], 0);
  kpis($('#kpis'), [
    { label: 'In all jars', value: money(total('spend') + total('save') + total('give')), tone: 'main' },
    { label: 'Saved for goals', value: money(total('save')), tone: 'good' },
    { label: 'Spend jars', value: money(total('spend')) },
    { label: 'Give jars', value: money(total('give')) },
  ]);

  const lead = kids.map((k, i) => ({ k, p: goalProgress(bal[i].save, k.target) })).sort((a, b) => b.p - a.p)[0];
  $('#verdict').textContent = `${lead.k.name} is ${pct(lead.p, 0)} of the way to ${lead.k.goal}.`;

  $('#kids').replaceChildren(...kids.map((k, i) => {
    const b = bal[i];
    const jars = h('div', { class: 'kpis' });
    kpis(jars, [
      { label: 'Spend', value: money(b.spend) },
      { label: 'Save', value: money(b.save), tone: 'good' },
      { label: 'Give', value: money(b.give) },
    ]);
    const bar = h('div', {});
    progress(bar, goalProgress(b.save, k.target));
    return h('div', { class: 'kid' },
      h('h3', { text: `${k.avatar} ${k.name}` }), jars,
      h('p', { class: 'muted', text: `${k.goal}: ${money(b.save)} saved of ${money(k.target, 0)}` }), bar);
  }));

  barChart($('#chart'), {
    labels: kids.map((k) => `${k.avatar} ${k.name}`),
    series: JARS.map((j) => ({ name: j[0].toUpperCase() + j.slice(1), data: bal.map((b) => b[j]) })),
    stacked: true,
    y: (x) => money(x, 0),
  });

  table($('#table'), ['Date', 'Kid', 'Entry', 'Note', 'Amount'],
    [...ledger].reverse().slice(0, 12).map((e) => [
      e.date, kids[e.kid] ? kids[e.kid].name : '', LABEL[e.type] || e.type, e.note,
      e.type === 'spend' ? `-${money(e.amount)}` : money(e.amount),
    ]),
    { num: [4] });
}

$('#entry').addEventListener('submit', () => {
  const f = readForm($('#entry'));
  const kids = kidsFrom(readForm($('#inputs')));
  const kid = Number(f.kid);
  const msg = $('#entry-msg');
  msg.textContent = '';
  if (!(f.amount > 0)) msg.textContent = 'Enter an amount above zero.';
  else if (f.type === 'spend' && !canSpend(balances(ledger, kid).spend, f.amount)) {
    msg.textContent = `Only ${money(balances(ledger, kid).spend)} is in ${kids[kid].name}'s Spend jar.`;
  } else {
    ledger.push(makeEntry({ kid, type: f.type, date: today(), amount: f.amount, note: f.note }, kids[kid].split));
  }
  render();
});

$('#pay-allowance').addEventListener('click', () => {
  kidsFrom(readForm($('#inputs'))).forEach((k, i) =>
    ledger.push(makeEntry({ kid: i, type: 'allowance', date: today(), amount: k.allowance, note: 'Weekly allowance' }, k.split)));
  render();
});

$('#pay-interest').addEventListener('click', () => {
  const v = readForm($('#inputs'));
  kidsFrom(v).forEach((k, i) => {
    const interest = monthlyInterest(balances(ledger, i).save, v.interest);
    if (interest > 0) ledger.push(makeEntry({ kid: i, type: 'interest', date: today(), amount: interest, note: 'Bank of Mom and Dad interest' }, k.split));
  });
  render();
});

$('#reset').addEventListener('click', () => { saved.clear(); location.reload(); });

onInput($('#inputs'), render);
render();
ready();
