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

const TOP = /\bmost\b|(?<!\b(?:least|less) )\bfrequent/i;
const BOTTOM = /\b(?:least|fewest|less|rarest|rarely)\b/i;
const ABSENT = /\b(?:not|never|absent|missing|without)\b|n[\u2019']t\b/i;

// A sentence that only talks about, say, the most drawn numbers may only name
// numbers from the most drawn lists. Sentences mixing several claims may name
// numbers from any list they mention. This catches plain mix-ups, not every
// possible wrong statement.
function misplacedNumbers(body, stats) {
  const nums = (key) => stats[key].map((x) => x.number);
  const wrong = new Set();
  for (const sentence of body.split(/(?<=[.!?])\s+|\n\s*\n/)) {
    const ok = new Set([stats.drawCount, stats.recentWindow]);
    const add = (list) => list.forEach((n) => ok.add(n));
    const top = TOP.test(sentence), bottom = BOTTOM.test(sentence), absent = ABSENT.test(sentence);
    if (!top && !bottom && !absent) continue;
    if (top) ['mostDrawn', 'mostDrawnRecent', 'mostDrawnExtra'].forEach((k) => add(nums(k)));
    if (bottom) add(nums('leastDrawn'));
    if (absent) add(stats.notDrawnRecent);
    for (const n of sentence.match(/\d+/g) ?? []) if (!ok.has(Number(n))) wrong.add(n);
  }
  return [...wrong];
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
  else {
    const misplaced = misplacedNumbers(body, stats);
    if (misplaced.length) problems.push(`numbers described as the wrong kind: ${misplaced.join(', ')}`);
  }
  return { ok: problems.length === 0, problems };
}
