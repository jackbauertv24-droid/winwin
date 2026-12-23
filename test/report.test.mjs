import { test } from 'node:test';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { computeStats, loadResults, lastTwelveMonths } from '../lib/stats.mjs';
import { checkCommentary } from '../lib/check-commentary.mjs';
import { factsForModel } from '../lib/facts.mjs';
import { renderReport } from '../build-report.mjs';

const loadDraws = (dir) => loadResults(dir).draws;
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
  assert.deepEqual(loadResults('results').conflicts, []);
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

test('conflicting files: the newest wins and the draw is reported', () => {
  const dir = mkdtempSync(join(tmpdir(), 'winwin-'));
  try {
    const save = (name, ds) => writeFileSync(join(dir, name), JSON.stringify(ds));
    save('marksix-2026-01-01-000000.json', [draw('26/001', [1, 2, 3, 4, 5, 6], 7), draw('26/002', [1, 2, 3, 4, 5, 6], 7)]);
    save('marksix-2026-01-08-000000.json', [draw('26/002', [1, 2, 3, 4, 5, 9], 7)]);
    const { draws: merged, conflicts } = loadResults(dir);
    assert.equal(merged.length, 2);
    assert.deepEqual(merged[0].mainNumbers, [1, 2, 3, 4, 5, 9]);
    assert.deepEqual(conflicts, ['26/002']);
    assert.match(renderReport({ ...computeStats(merged), conflicts }, null), /disagree on draw 26\/002/);
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test('figures cover the 12 months up to the newest draw', () => {
  const on = (id, date) => ({ ...draw(id, [1, 2, 3, 4, 5, 6], 7), date });
  const kept = lastTwelveMonths([on('27/030', '15/03/2027'), on('26/031', '16/03/2026'), on('26/030', '15/03/2026')]);
  assert.deepEqual(kept.map((d) => d.drawId), ['27/030', '26/031']);
});

test('commentary that puts a number in the wrong group is rejected', () => {
  const s = {
    drawCount: 124, recentWindow: 20, notDrawnRecent: [16, 48],
    mostDrawn: [{ number: 7 }, { number: 28 }], leastDrawn: [{ number: 49 }, { number: 38 }],
    mostDrawnRecent: [{ number: 11 }], mostDrawnExtra: [{ number: 8 }],
  };
  const filler = ' Each draw is random and these patterns describe the past only.'.repeat(6);
  const check = (text) => checkCommentary(text + filler, s).ok;
  assert.equal(check('Across all 124 draws, 7 and 28 came up most. The least drawn were 49 and 38.'), true);
  assert.equal(check('The numbers 7 and 28 came up most, while 49 and 38 came up least.'), true);
  assert.equal(check('In the last 20 draws 11 was the most frequent, and 16 and 48 did not appear.'), true);
  assert.equal(check('Across all draws, 49 came up most.'), false);
  assert.equal(check('The least frequent number was 7.'), false);
  assert.equal(check('In the recent draws, 11 did not appear.'), false);
});
