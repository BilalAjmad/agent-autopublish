import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { AGENTS } from '../src/agents.js';
import { CliError, parseArgs } from '../src/cli.js';

const BIN = fileURLToPath(new URL('../bin/agent-autopublish.js', import.meta.url));

function makeHome(t) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-autopublish-cli-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  return home;
}

function cleanEnv(extra = {}) {
  const env = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (key.toUpperCase() === 'PATH') continue;
    env[key] = value;
  }
  return { ...env, PATH: '', ...extra };
}

function runCli(args) {
  return spawnSync(process.execPath, [BIN, ...args], {
    encoding: 'utf8',
    env: cleanEnv(),
    input: '',
  });
}

test('parseArgs parses commands, flags, and defaults', () => {
  assert.deepEqual(parseArgs(['install', '--agents=Claude,Cursor', '--yes', '--private', '--home', '/tmp/x', '--json']), {
    command: 'install',
    agents: ['claude', 'cursor'],
    all: false,
    yes: true,
    visibility: 'private',
    account: null,
    home: '/tmp/x',
    project: null,
    dryRun: false,
    json: true,
    help: false,
    version: false,
  });
  assert.equal(parseArgs([]).command, 'install');
  assert.equal(parseArgs(['doctor']).command, 'status');
  assert.equal(parseArgs(['help']).help, true);
  assert.equal(parseArgs(['--version']).command, 'help');
  assert.equal(parseArgs(['install', '--project']).project, '.');
  assert.equal(parseArgs(['install', '--project', '/tmp/repo']).project, '/tmp/repo');
  assert.equal(parseArgs(['install', '--project=/tmp/repo']).project, '/tmp/repo');
  assert.throws(() => parseArgs(['bogus']), CliError);
  assert.throws(() => parseArgs(['--nope']), CliError);
  assert.throws(() => parseArgs(['--visibility', 'weird']), CliError);
  assert.throws(() => parseArgs(['--agents']), CliError);
});

test('install detects agents and installs the rule in JSON mode', (t) => {
  const home = makeHome(t);
  fs.mkdirSync(path.join(home, '.claude'));
  fs.mkdirSync(path.join(home, '.cursor'));

  const result = runCli(['install', '--yes', '--home', home, '--account', 'tester', '--json']);
  assert.equal(result.status, 0, result.stderr);
  const data = JSON.parse(result.stdout);
  assert.equal(data.command, 'install');
  assert.equal(data.account, 'tester');
  assert.equal(data.visibility, 'public');
  assert.deepEqual([...data.selected].sort(), ['claude', 'cursor']);
  assert.equal(data.github.ghInstalled, false);
  assert.deepEqual(data.results.map((item) => item.action), ['created', 'created']);

  const claudeText = fs.readFileSync(path.join(home, '.claude', 'CLAUDE.md'), 'utf8');
  assert.match(claudeText, /`tester`/);
  assert.match(claudeText, /New repos default to public/);
  assert.ok(fs.existsSync(path.join(home, '.cursor', 'rules', 'github-publish.mdc')));
  assert.equal(fs.existsSync(path.join(home, '.codex', 'AGENTS.md')), false);
});

test('install works with --agents, --private, and the default command', (t) => {
  const home = makeHome(t);
  const result = runCli(['--agents', 'claude', '--visibility', 'private', '--account', 'tester', '--home', home, '--json']);
  assert.equal(result.status, 0, result.stderr);
  const data = JSON.parse(result.stdout);
  assert.deepEqual(data.selected, ['claude']);
  const claudeText = fs.readFileSync(path.join(home, '.claude', 'CLAUDE.md'), 'utf8');
  assert.match(claudeText, /gh repo create <kebab-case-name> --private --source \. --push/);
  assert.match(claudeText, /New repos default to private/);
});

test('status reports detection and installation, uninstall removes the rule', (t) => {
  const home = makeHome(t);
  fs.mkdirSync(path.join(home, '.claude'));
  runCli(['install', '--yes', '--home', home, '--account', 'tester', '--json']);

  const status = JSON.parse(runCli(['status', '--home', home, '--json']).stdout);
  assert.equal(status.command, 'status');
  assert.equal(status.agents.length, AGENTS.length);
  const claude = status.agents.find((agent) => agent.id === 'claude');
  const codex = status.agents.find((agent) => agent.id === 'codex');
  assert.equal(claude.detected, true);
  assert.equal(claude.installed, true);
  assert.equal(codex.detected, false);
  assert.equal(codex.installed, false);

  const uninstall = JSON.parse(runCli(['uninstall', '--yes', '--home', home, '--json']).stdout);
  assert.equal(uninstall.command, 'uninstall');
  assert.deepEqual(uninstall.results.map((item) => item.action), ['deleted']);
  assert.equal(fs.existsSync(path.join(home, '.claude', 'CLAUDE.md')), false);

  const after = JSON.parse(runCli(['status', '--home', home, '--json']).stdout);
  assert.equal(after.agents.find((agent) => agent.id === 'claude').installed, false);
});

test('install exits 1 when nothing is detected or wrong ids are given', (t) => {
  const home = makeHome(t);
  const none = runCli(['install', '--yes', '--home', home]);
  assert.equal(none.status, 1);
  assert.match(none.stderr, /No agents detected/);

  const unknown = runCli(['install', '--agents', 'nope', '--home', home]);
  assert.equal(unknown.status, 1);
  assert.match(unknown.stderr, /Unknown agent id: nope/);

  const badOption = runCli(['install', '--what', '--home', home]);
  assert.equal(badOption.status, 1);
  assert.match(badOption.stderr, /Unknown option: --what/);

  const badVisibility = runCli(['install', '--visibility', 'secret', '--home', home]);
  assert.equal(badVisibility.status, 1);
  assert.match(badVisibility.stderr, /must be "public" or "private"/);
});

test('dry run reports changes without writing files', (t) => {
  const home = makeHome(t);
  fs.mkdirSync(path.join(home, '.cursor'));
  const result = runCli(['install', '--yes', '--dry-run', '--home', home, '--account', 'tester', '--json']);
  assert.equal(result.status, 0, result.stderr);
  const data = JSON.parse(result.stdout);
  assert.equal(data.dryRun, true);
  assert.deepEqual(data.results.map((item) => item.action), ['created']);
  assert.equal(fs.existsSync(path.join(home, '.cursor', 'rules', 'github-publish.mdc')), false);
});

test('install --project writes project files and status reports project scope', (t) => {
  const home = makeHome(t);
  const project = makeHome(t);
  const result = runCli(['install', '--project', project, '--agents', 'claude,cursor', '--yes', '--home', home, '--account', 'tester', '--json']);
  assert.equal(result.status, 0, result.stderr);
  const data = JSON.parse(result.stdout);
  assert.equal(data.scope, 'project');
  assert.equal(data.project, path.resolve(project));
  assert.deepEqual(data.results.map((item) => item.relPath), ['CLAUDE.md', '.cursor/rules/github-publish.mdc']);
  assert.ok(fs.existsSync(path.join(project, 'CLAUDE.md')));
  assert.ok(fs.existsSync(path.join(project, '.cursor', 'rules', 'github-publish.mdc')));
  assert.equal(fs.existsSync(path.join(home, '.claude', 'CLAUDE.md')), false);

  const status = JSON.parse(runCli(['status', '--project', project, '--home', home, '--json']).stdout);
  assert.equal(status.scope, 'project');
  assert.equal(status.agents.find((agent) => agent.id === 'claude').installed, true);
  assert.equal(status.agents.find((agent) => agent.id === 'codex').installed, false);
});

test('list, help, and version work', (t) => {
  const home = makeHome(t);
  fs.mkdirSync(path.join(home, '.claude'));
  const list = runCli(['list', '--home', home, '--json']);
  assert.equal(list.status, 0, list.stderr);
  const data = JSON.parse(list.stdout);
  assert.equal(data.agents.length, AGENTS.length);
  assert.equal(data.agents.find((agent) => agent.id === 'claude').detected, true);
  assert.equal(data.agents.find((agent) => agent.id === 'codex').detected, false);

  const help = runCli(['--help']);
  assert.equal(help.status, 0);
  assert.match(help.stdout, /USAGE/);
  assert.match(help.stdout, /agent-autopublish/);

  const version = runCli(['--version']);
  assert.equal(version.status, 0);
  assert.match(version.stdout.trim(), /^\d+\.\d+\.\d+$/);
});
