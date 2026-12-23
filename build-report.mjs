// Weekly Mark Six report. Code computes and writes every figure; the model's
// commentary (if it passed its checks) only goes underneath.
//
//   node build-report.mjs stats  RESULTS_DIR STATS_OUT FACTS_OUT
//   node build-report.mjs report STATS_JSON OUT_MD [COMMENTARY_MD]
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { loadResults, lastTwelveMonths, computeStats } from './lib/stats.mjs';
import { factsForModel } from './lib/facts.mjs';
import { checkCommentary } from './lib/check-commentary.mjs';

const write = (path, text) => { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, text); };
const list = (xs) => xs.map(({ number, count }) => `| ${number} | ${count} |`).join('\n');

export function renderReport(s, commentary, generatedAt = new Date().toISOString()) {
  return `# Mark Six Lottery Analysis

**Generated:** ${generatedAt.replace(/\.\d+Z$/, 'Z')}
**Draws covered:** ${s.drawCount} (${s.firstDraw.id} on ${s.firstDraw.date} to ${s.lastDraw.id} on ${s.lastDraw.date}), last 12 months
${s.conflicts?.length ? `
> **Check the data:** results files disagree on ${s.conflicts.length === 1 ? 'draw' : 'draws'} ${s.conflicts.join(', ')}. The newest file was used.
` : ''}
## Most drawn numbers

| Number | Times drawn |
| --- | --- |
${list(s.mostDrawn)}

## Least drawn numbers

| Number | Times drawn |
| --- | --- |
${list(s.leastDrawn)}

## Last ${s.recentWindow} draws

| Number | Times drawn |
| --- | --- |
${list(s.mostDrawnRecent)}

Not drawn in the last ${s.recentWindow} draws: ${s.notDrawnRecent.length ? s.notDrawnRecent.join(', ') : 'none'}.

## Balance and patterns

- **Odd / even:** ${s.oddPercent}% odd, ${s.evenPercent}% even
- **Draws with two consecutive numbers:** ${s.consecutiveDraws} (${s.consecutivePercent}%)
- **Sum of the six main numbers:** lowest ${s.sumMin}, median ${s.sumMedian}, highest ${s.sumMax}

## Extra number

| Number | Times drawn |
| --- | --- |
${list(s.mostDrawnExtra)}

## Commentary

${commentary
    ? `${commentary.trim()}\n\n*Written by a small local model from the figures above; automatic checks limit which ball numbers it may mention, but the wording may contain mistakes. If it disagrees with the tables, trust the tables.*`
    : '*No commentary this week: the model step did not produce text that passed its checks. The figures above are unaffected.*'}

*Lottery draws are random. These figures describe past draws only and say nothing about future ones.*
`;
}

if (process.argv[1]?.endsWith('build-report.mjs')) {
  const [mode, ...args] = process.argv.slice(2);
  if (mode === 'stats') {
    const [resultsDir, statsOut, factsOut] = args;
    const { draws, conflicts } = loadResults(resultsDir);
    const covered = lastTwelveMonths(draws);
    const inWindow = new Set(covered.map((d) => d.drawId));
    // Conflicts drop out of the report (and the alert) with the draws themselves.
    const stats = { ...computeStats(covered), conflicts: conflicts.filter((id) => inWindow.has(id)) };
    if (stats.conflicts.length) console.log(`::warning::results files disagree on draws: ${stats.conflicts.join(', ')}`);
    write(statsOut, JSON.stringify(stats, null, 2) + '\n');
    write(factsOut, JSON.stringify(factsForModel(stats), null, 2) + '\n');
    console.log(`stats for ${stats.drawCount} draws, ${stats.firstDraw.id} to ${stats.lastDraw.id}`);
  } else if (mode === 'report') {
    const [statsPath, outPath, commentaryPath] = args;
    const stats = JSON.parse(readFileSync(statsPath, 'utf8'));
    let commentary = null;
    if (commentaryPath && existsSync(commentaryPath)) {
      const text = readFileSync(commentaryPath, 'utf8');
      const check = checkCommentary(text, stats);
      if (check.ok) commentary = text;
      else console.log(`commentary left out: ${check.problems.join('; ')}`);
    }
    write(outPath, renderReport(stats, commentary));
    console.log(`wrote ${outPath} (${commentary ? 'with' : 'without'} commentary)`);
    if (process.env.GITHUB_OUTPUT) writeFileSync(process.env.GITHUB_OUTPUT, `commentary=${commentary ? 'ok' : 'skipped'}\nconflicts=${(stats.conflicts ?? []).join(', ')}\n`, { flag: 'a' });
  } else {
    console.error('usage: node build-report.mjs stats|report ...');
    process.exitCode = 2;
  }
}
