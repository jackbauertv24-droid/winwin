// Decides whether the model's commentary is safe to publish.
// The tables carry every figure; the commentary may name ball numbers that
// appear in the stats, and nothing else numeric.
const BANNED = /\b(hot|cold|due|overdue|lucky|unlucky|streak|predict\w*|forecast\w*|likely|chance[sd]?|odds|should (?:play|pick|choose)|recommend\w*|strateg\w*|bet|bets|betting)\b/i;

export function allowedNumbers(stats) {
  const s = new Set([stats.drawCount, stats.recentWindow]);
  for (const key of ['mostDrawn', 'leastDrawn', 'mostDrawnRecent', 'mostDrawnExtra']) {
    for (const { number } of stats[key]) s.add(number);
  }
  for (const n of stats.notDrawnRecent) s.add(n);
  return s;
}

export function checkCommentary(text, stats) {
  const problems = [];
  const body = (text ?? '').trim();
  const words = body.split(/\s+/).filter(Boolean).length;
  if (words < 60) problems.push(`too short (${words} words)`);
  if (words > 400) problems.push(`too long (${words} words)`);
  if (/^#|\|/m.test(body)) problems.push('contains headings or tables');
  const banned = body.match(BANNED);
  if (banned) problems.push(`uses banned wording: "${banned[0]}"`);
  const allowed = allowedNumbers(stats);
  const stray = [...new Set((body.match(/\d+(?:[.,]\d+)?/g) ?? []))]
    .filter((n) => !(/^\d+$/.test(n) && allowed.has(Number(n))));
  if (stray.length) problems.push(`numbers not allowed in commentary: ${stray.join(', ')}`);
  return { ok: problems.length === 0, problems };
}
