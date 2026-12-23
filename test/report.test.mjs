import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeStats, loadDraws } from '../lib/stats.mjs';
import { checkCommentary } from '../lib/check-commentary.mjs';
import { factsForModel } from '../lib/facts.mjs';
import { renderReport } from '../build-report.mjs';

const draw = (id, mainNumbers, extraNumber) => ({ drawId: id, date: '01/01/2026', sbName: '', mainNumbers, extraNumber });
const draws = [
  draw('26/003', [1, 2, 10, 20, 30, 40], 7),
  draw('26/002', [1, 3, 11, 21, 31, 41], 8),
  draw('26/001', [1, 4, 12, 22, 32, 49], 7),
];

test('counts and balance come from the draws', () => {
  const s = computeStats(draws, { recentWindow: 2, top: 2 });
  assert.equal(s.drawCount, 3);
  assert.deepEqual(s.mostDrawn[0], { number: 1, count: 3 });
  assert.equal(s.firstDraw.id, '26/001');
  assert.equal(s.lastDraw.id, '26/003');
  assert.equal(s.consecutiveDraws, 1); // only the newest draw has a pair (1, 2)
});

test('consecutive pairs are counted per draw', () => {
  const s = computeStats([draw('26/001', [5, 6, 20, 30, 40, 45], 1), draw('26/002', [5, 7, 20, 30, 40, 45], 1)]);
  assert.equal(s.consecutiveDraws, 1);
});

test('real results merge without gaps or conflicts', () => {
  const all = loadDraws('results');
  assert.ok(all.length >= 100);
  assert.equal(new Set(all.map((d) => d.drawId)).size, all.length);
});

test('commentary with counts, odds talk or tables is rejected', () => {
  const s = computeStats(loadDraws('results'));
  const good = `The numbers ${s.mostDrawn.map((x) => x.number).join(', ')} came up most across all ${s.drawCount} draws. `.repeat(6);
  assert.equal(checkCommentary(good, s).ok, true);
  assert.equal(checkCommentary(good + ' It appeared 23 times.', s).ok, false);
  assert.equal(checkCommentary(good + ' 7 is hot.', s).ok, false);
  assert.equal(checkCommentary(good + '\n| a | b |', s).ok, false);
});

test('the model sees no counts or percentages', () => {
  const facts = JSON.stringify(factsForModel(computeStats(loadDraws('results'))));
  assert.doesNotMatch(facts, /percent|count|%/i);
});

test('the report always carries the figures, with or without commentary', () => {
  const s = computeStats(loadDraws('results'));
  assert.match(renderReport(s, null), /No commentary this week/);
  assert.match(renderReport(s, 'Some words.'), /Some words\./);
  assert.match(renderReport(s, null), new RegExp(`\\| ${s.mostDrawn[0].number} \\| ${s.mostDrawn[0].count} \\|`));
});
