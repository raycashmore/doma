import assert from 'node:assert/strict';
import test from 'node:test';

import { formatRuns } from './prod-runs.mjs';

const entry = (fields) =>
  JSON.stringify({ kind: 'Completion', identifier: 'schedule/sync:runOnTimer', timestamp: 0, ...fields });

test('lists completed runs of the named module with their trigger and result', () => {
  const runs = formatRuns(
    [
      entry({ caller: 'Cron', success: true }),
      entry({ caller: 'Cron', error: 'private detail' }),
      entry({ identifier: 'email/triage:run', caller: 'Cron' }),
      entry({ kind: 'Progress' }),
      'not json',
      ''
    ],
    'schedule/sync'
  );

  assert.equal(runs.length, 2);
  assert.match(runs[0], /schedule\/sync:runOnTimer {2}Cron {2}ok$/);
  assert.match(runs[1], /schedule\/sync:runOnTimer {2}Cron {2}FAILED$/);
});

test('does not match a longer function or module name', () => {
  const lines = [entry({}), entry({ identifier: 'schedule/syncPolicy:run' })];

  assert.equal(formatRuns(lines, 'schedule/sync:run').length, 0);
  assert.equal(formatRuns(lines, 'schedule/sync').length, 1);
});

test('never prints log lines or error text', () => {
  const [run] = formatRuns(
    [entry({ caller: 'Cron', error: 'private error', logLines: ['private log'] })],
    'schedule/sync'
  );

  assert.doesNotMatch(run, /private/);
});
