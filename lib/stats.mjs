// Every figure in the weekly report is computed here, never by the LLM.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const BALLS = Array.from({ length: 49 }, (_, i) => i + 1);

// Each weekly scrape holds the latest ~20 draws, so files overlap.
// Merge them into one list, newest first, keyed by draw number. If two files
// disagree on a draw, the newest file wins and the draw is listed in
// `conflicts`, so one bad scrape can't block every later report.
export function loadResults(dir) {
  const byKey = new Map();
  const conflicts = new Set();
  const files = readdirSync(dir).filter((f) => /^marksix-.*\.json$/.test(f)).sort();
  for (const f of files) {
    for (const d of JSON.parse(readFileSync(join(dir, f), 'utf8'))) {
      const key = drawKey(d);
      const prev = byKey.get(key);
      if (prev && numbersOf(prev) !== numbersOf(d)) conflicts.add(key);
      byKey.set(key, d);
    }
  }
  const draws = [...byKey.values()].sort((a, b) => drawKey(b) - drawKey(a));
  return { draws, conflicts: draws.filter((d) => conflicts.has(drawKey(d))).map((d) => d.drawId) };
}

const numbersOf = (d) => JSON.stringify([d.mainNumbers, d.extraNumber]);

// Keeps the draws from the 12 months up to the newest one, so the figures
// always cover a similar span instead of growing forever.
export function lastTwelveMonths(draws) {
  if (draws.length === 0) return draws;
  const cutoff = dateKey(draws[0]) - 10000; // same day, one year earlier
  return draws.filter((d) => dateKey(d) > cutoff);
}

// "19/12/2026" -> 20261219
function dateKey(d) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(d.date);
  if (!m) throw new Error(`bad date in draw ${d.drawId}: ${d.date}`);
  return Number(m[3] + m[2] + m[1]);
}

// "26/134" or "26/096 ANN" -> 26134
export function drawKey(d) {
  const m = /^(\d{2})\/(\d{3})/.exec(d.drawId);
  if (!m) throw new Error(`bad draw id: ${d.drawId}`);
  return Number(m[1]) * 1000 + Number(m[2]);
}

function tally(draws, pick) {
  const c = new Map(BALLS.map((n) => [n, 0]));
  for (const d of draws) for (const n of pick(d)) c.set(n, c.get(n) + 1);
  return c;
}

const rank = (counts) => [...BALLS].sort((a, b) => counts.get(b) - counts.get(a) || a - b);
const pct = (x, total) => Math.round((1000 * x) / total) / 10;

export function computeStats(draws, { recentWindow = 20, top = 5 } = {}) {
  if (draws.length === 0) throw new Error('no draws');
  const all = tally(draws, (d) => d.mainNumbers);
  const recentDraws = draws.slice(0, recentWindow);
  const recent = tally(recentDraws, (d) => d.mainNumbers);
  const extra = tally(draws, (d) => [d.extraNumber]);
  const mains = draws.flatMap((d) => d.mainNumbers);
  const odd = mains.filter((n) => n % 2 === 1).length;
  const sums = draws.map((d) => d.mainNumbers.reduce((a, b) => a + b, 0)).sort((a, b) => a - b);
  const consecutive = draws.filter((d) =>
    [...d.mainNumbers].sort((a, b) => a - b).some((n, i, s) => i > 0 && n - s[i - 1] === 1)).length;
  const pairs = (counts, list) => list.map((n) => ({ number: n, count: counts.get(n) }));
  const byAll = rank(all);
  return {
    drawCount: draws.length,
    firstDraw: { id: draws.at(-1).drawId, date: draws.at(-1).date },
    lastDraw: { id: draws[0].drawId, date: draws[0].date },
    mostDrawn: pairs(all, byAll.slice(0, top)),
    leastDrawn: pairs(all, byAll.slice(-top).reverse()),
    recentWindow: recentDraws.length,
    mostDrawnRecent: pairs(recent, rank(recent).slice(0, top)),
    notDrawnRecent: BALLS.filter((n) => recent.get(n) === 0),
    oddPercent: pct(odd, mains.length),
    evenPercent: pct(mains.length - odd, mains.length),
    consecutiveDraws: consecutive,
    consecutivePercent: pct(consecutive, draws.length),
    sumMin: sums[0],
    sumMax: sums.at(-1),
    sumMedian: sums[Math.floor(sums.length / 2)],
    mostDrawnExtra: pairs(extra, rank(extra).slice(0, 3)),
  };
}
