import { cpSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { readSnapshot } from './snapshot.ts';
import { createBoard } from './valuation.ts';
import { buildDossier } from './vendor/makefun-board.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const { values } = parseArgs({
  options: { input: { type: 'string' }, output: { type: 'string' } },
});
const input = values.input ?? '/input/snapshot.json';
const output = values.output ?? process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const board = createBoard(readSnapshot(readFileSync(input, 'utf8')));
const payload = JSON.stringify(board);
const screenshots = join(root, 'screenshots');
const imageCount = readdirSync(screenshots, { withFileTypes: true })
  .filter((entry) => entry.isFile() && /\.(png|jpe?g)$/i.test(entry.name) && !entry.name.startsWith('.')).length;
if (imageCount < 3 || imageCount > 4) throw new RangeError(`Expected three or four dashboard captures, received ${imageCount}.`);

mkdirSync(output, { recursive: true });
writeFileSync(join(output, 'board.json'), `${payload}\n`, 'utf8');
writeFileSync(join(output, 'data.js'), `globalThis.signalDeskData = ${payload};\n`, 'utf8');
cpSync(join(root, 'dashboard'), join(output, 'dashboard'), { recursive: true });
cpSync(screenshots, join(output, 'screenshots'), { recursive: true });
const dossier = buildDossier(output, {
  text_max_bytes: 65_536,
  dashboard: { max_files: 400, max_bytes: 4 * 1024 * 1024 },
  screenshots: { max: 4, max_bytes: 512 * 1024 },
});
if (dossier.length > 1.5 * 1024 * 1024) throw new RangeError(`Dossier too large: ${dossier.length} bytes.`);
writeFileSync(join(output, 'dossier.json'), dossier);
console.log(`Signal Desk wrote ${board.rows.length} ranked candidates and ${dossier.length} dossier bytes.`);
