import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { detectAgents, findBinary } from '../src/detect.js';
import { detectGitHub } from '../src/github.js';

function makeHome(t) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-autopublish-detect-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  return home;
}

test('detectAgents finds agents by config dir, config file, and PATH binary', (t) => {
  const home = makeHome(t);
  fs.mkdirSync(path.join(home, '.claude'));
  fs.writeFileSync(path.join(home, '.cursorrules'), 'legacy rules');
  const binDir = path.join(home, 'bin');
  fs.mkdirSync(binDir);
  fs.writeFileSync(path.join(binDir, 'codex.cmd'), '@echo off');

  const found = detectAgents({ home, env: { PATH: binDir }, platform: 'win32' });
  const byId = Object.fromEntries(found.map((entry) => [entry.id, entry]));

  assert.equal(byId.claude.detected, true);
  assert.ok(byId.claude.reasons.includes('~/.claude'));
  assert.equal(byId.cursor.detected, true);
  assert.ok(byId.cursor.reasons.includes('~/.cursorrules'));
  assert.equal(byId.codex.detected, true);
  assert.ok(byId.codex.reasons.includes('bin codex'));
  assert.equal(byId.opencode.detected, false);
  assert.deepEqual(byId.opencode.reasons, []);
});

test('detectAgents detects nested config dirs such as Windsurf under .codeium', (t) => {
  const home = makeHome(t);
  fs.mkdirSync(path.join(home, '.codeium', 'windsurf'), { recursive: true });
  const found = detectAgents({ home, env: { PATH: '' }, platform: 'linux' });
  const windsurf = found.find((entry) => entry.id === 'windsurf');
  assert.equal(windsurf.detected, true);
  assert.ok(windsurf.reasons.includes('~/.codeium/windsurf'));
});

test('findBinary uses PATH extensions on Windows and bare names elsewhere', (t) => {
  const home = makeHome(t);
  const binDir = path.join(home, 'bin');
  fs.mkdirSync(binDir);
  fs.writeFileSync(path.join(binDir, 'opencode.cmd'), '@echo off');
  fs.writeFileSync(path.join(binDir, 'claude'), '#!/bin/sh');

  assert.equal(findBinary('opencode', { PATH: binDir }, 'win32'), path.join(binDir, 'opencode.cmd'));
  assert.equal(findBinary('opencode', { PATH: binDir }, 'linux'), null);
  assert.equal(findBinary('claude', { PATH: binDir }, 'linux'), path.join(binDir, 'claude'));
  assert.equal(findBinary('missing', { PATH: binDir }, 'win32'), null);
});

test('detectGitHub reports missing gh, unauthenticated gh, and authenticated account', () => {
  const missing = detectGitHub({
    runner: () => ({ status: 1, stdout: '', stderr: '', error: new Error('ENOENT') }),
  });
  assert.deepEqual(missing, { ghInstalled: false, authenticated: false, account: null, version: null });

  const unauth = detectGitHub({
    runner: (cmd, args) => {
      if (args[0] === '--version') return { status: 0, stdout: 'gh version 2.95.0 (2026-06-17)\n', stderr: '', error: null };
      return { status: 1, stdout: '', stderr: 'not logged in', error: null };
    },
  });
  assert.equal(unauth.ghInstalled, true);
  assert.equal(unauth.authenticated, false);
  assert.equal(unauth.version, 'gh version 2.95.0 (2026-06-17)');

  const authed = detectGitHub({
    runner: (cmd, args) => {
      if (args[0] === '--version') return { status: 0, stdout: 'gh version 2.95.0\n', stderr: '', error: null };
      return { status: 0, stdout: 'octocat\n', stderr: '', error: null };
    },
  });
  assert.equal(authed.authenticated, true);
  assert.equal(authed.account, 'octocat');
});
