// Read-only: lists recent production runs of Convex functions, so a timer or scheduled job can be
// checked after a deploy. Prints only time, function, trigger and result. Log lines and error text
// can hold household data, so they are never printed.
//   pnpm prod:runs schedule/sync
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const QUIET_MS = 3_000;
const LIMIT_MS = 45_000;

// A module (`schedule/sync`) matches its functions; a full name (`schedule/sync:run`) matches only itself.
export function formatRuns(lines, name) {
  return lines.flatMap((line) => {
    let entry;
    try {
      entry = JSON.parse(line);
    } catch {
      return [];
    }
    const identifier = String(entry?.identifier);
    if (entry?.kind !== 'Completion' || !(identifier === name || identifier.startsWith(`${name}:`))) return [];
    const time = new Date(entry.timestamp * 1000).toLocaleString('sv-SE');
    const result = entry.error || entry.success === false ? 'FAILED' : 'ok';
    return [`${time}  ${entry.identifier}  ${entry.caller ?? 'unknown'}  ${result}`];
  });
}

// `convex logs` keeps streaming after the history, so stop it once it goes quiet. `--history` takes
// no number: asked for more entries than exist, the CLI silently returns only some of them.
function readHistory() {
  return new Promise((resolve, reject) => {
    const child = spawn('npx', ['convex', 'logs', '--prod', '--history', '--success', '--jsonl'], {
      cwd: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../packages/convex'),
      stdio: ['ignore', 'pipe', 'ignore'],
      detached: true
    });
    let output = '';
    let quiet;
    let stopped = false;
    const killGroup = () => {
      try {
        process.kill(-child.pid);
      } catch (error) {
        if (error.code !== 'ESRCH') throw error;
      }
    };
    const stop = () => {
      stopped = true;
      killGroup();
    };
    // The child has its own process group, so an interrupt here would leave it polling production.
    const signals = ['SIGINT', 'SIGTERM', 'SIGHUP'];
    const interrupt = () => {
      killGroup();
      process.exit(130);
    };
    for (const signal of signals) process.once(signal, interrupt);
    const limit = setTimeout(stop, LIMIT_MS);
    child.stdout.on('data', (chunk) => {
      output += chunk;
      clearTimeout(quiet);
      quiet = setTimeout(stop, QUIET_MS);
    });
    child.on('error', reject);
    child.on('close', (code) => {
      for (const signal of signals) process.off(signal, interrupt);
      clearTimeout(limit);
      clearTimeout(quiet);
      if (!stopped) reject(new Error(`convex logs stopped early (exit ${code}). Check your Convex CLI login.`));
      else if (!output) reject(new Error(`convex logs returned nothing in ${LIMIT_MS / 1000} seconds.`));
      else resolve(output.split('\n'));
    });
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const name = process.argv[2];
  if (!name) {
    console.error('Usage: pnpm prod:runs <module-or-function>, for example schedule/sync');
    process.exit(2);
  }
  const runs = formatRuns(await readHistory(), name);
  if (runs.length === 0) {
    console.error(`No run of ${name} in the recent production log history.`);
    process.exit(1);
  }
  console.log(runs.join('\n'));
}
