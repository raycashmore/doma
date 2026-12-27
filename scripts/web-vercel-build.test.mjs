import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../apps/web/scripts/vercel-build.sh', import.meta.url));

/** Runs the build with a stand-in pnpm, and reports whether it got as far as deploying Convex. */
function runBuild(t, env) {
  const bin = mkdtempSync(path.join(os.tmpdir(), 'doma-web-build-'));
  t.after(() => rmSync(bin, { recursive: true, force: true }));
  writeFileSync(path.join(bin, 'pnpm'), '#!/bin/sh\necho "pnpm $*"\n', { mode: 0o755 });
  const result = spawnSync('bash', [script], {
    encoding: 'utf8',
    env: { PATH: `${bin}:${process.env.PATH}`, ...env }
  });
  return { ...result, deploysConvex: result.stdout.includes('convex deploy') };
}

const PROD_KEY = 'prod:example-name-123|secret';
const PREVIEW_KEY = 'preview:example-team:example-project|secret';

test('production deploys Convex from main', (t) => {
  const build = runBuild(t, {
    VERCEL_ENV: 'production',
    VERCEL_GIT_COMMIT_REF: 'main',
    CONVEX_DEPLOY_KEY: PROD_KEY
  });
  assert.equal(build.status, 0, build.stderr);
  assert.ok(build.deploysConvex);
});

test('a preview deploys Convex with the preview key', (t) => {
  const build = runBuild(t, {
    VERCEL_ENV: 'preview',
    VERCEL_GIT_COMMIT_REF: 'some-branch',
    CONVEX_DEPLOY_KEY: PREVIEW_KEY
  });
  assert.equal(build.status, 0, build.stderr);
  assert.ok(build.deploysConvex);
});

const refused = {
  'another branch promoted to production': {
    VERCEL_ENV: 'production',
    VERCEL_GIT_COMMIT_REF: 'some-branch',
    CONVEX_DEPLOY_KEY: PROD_KEY
  },
  'production with a preview key': {
    VERCEL_ENV: 'production',
    VERCEL_GIT_COMMIT_REF: 'main',
    CONVEX_DEPLOY_KEY: PREVIEW_KEY
  },
  'production without a key': { VERCEL_ENV: 'production', VERCEL_GIT_COMMIT_REF: 'main' },
  'a preview with the production key': {
    VERCEL_ENV: 'preview',
    VERCEL_GIT_COMMIT_REF: 'main',
    CONVEX_DEPLOY_KEY: PROD_KEY
  },
  'a preview without a key': { VERCEL_ENV: 'preview', VERCEL_GIT_COMMIT_REF: 'some-branch' }
};

for (const [name, env] of Object.entries(refused)) {
  test(`stops before deploying Convex: ${name}`, (t) => {
    const build = runBuild(t, env);
    assert.equal(build.status, 1);
    assert.ok(!build.deploysConvex);
  });
}
