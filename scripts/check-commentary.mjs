// usage: node scripts/check-commentary.mjs stats.json commentary.md
// Exits 0 if the commentary may be published, 1 otherwise.
import { readFileSync } from 'node:fs';
import { checkCommentary } from '../lib/check-commentary.mjs';

const [statsPath, textPath] = process.argv.slice(2);
const result = checkCommentary(readFileSync(textPath, 'utf8'), JSON.parse(readFileSync(statsPath, 'utf8')));
if (result.ok) console.log('commentary passed checks');
else console.log(`commentary rejected: ${result.problems.join('; ')}`);
process.exitCode = result.ok ? 0 : 1;
