import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { expect, it } from 'vitest';

const botSource = fileURLToPath(new URL('.', import.meta.url));
const convexSource = fileURLToPath(new URL('../../../packages/convex/convex/', import.meta.url));

const code = readdirSync(botSource, { recursive: true, encoding: 'utf8' })
  .filter((path) => path.endsWith('.ts') && !path.endsWith('.test.ts'))
  .map((path) => readFileSync(botSource + path, 'utf8'))
  .join('\n');
const references = [
  ...code.matchAll(/makeFunctionReference<\s*'(query|mutation|action)'[\s\S]*?>\(\s*'([^':]+):(\w+)'/g)
].map(([, kind, file, name]) => ({ kind, file, name }));

it('reads every Convex function name in the bot', () => {
  expect(references.length).toBeGreaterThan(0);
  expect(references).toHaveLength(code.split('makeFunctionReference<').length - 1);
});

// The names are plain strings, so nothing else notices when one stops matching the backend.
it.each(references)('$file:$name is a public Convex $kind', ({ kind, file, name }) => {
  expect(readFileSync(`${convexSource}${file}.ts`, 'utf8')).toMatch(new RegExp(`export const ${name} = ${kind}\\(`));
});
