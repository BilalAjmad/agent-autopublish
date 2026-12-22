import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildRule, hasBlock } from '../src/rule.js';
import { installRule, ruleStatus, uninstallRule } from '../src/install.js';

function makeHome(t) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-autopublish-install-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  return home;
}

test('installRule creates and appends targets for selected agents only', (t) => {
  const home = makeHome(t);
  const claudeFile = path.join(home, '.claude', 'CLAUDE.md');
  fs.mkdirSync(path.dirname(claudeFile), { recursive: true });
  fs.writeFileSync(claudeFile, '# My rules\n\nKeep this line.\n');
  fs.mkdirSync(path.join(home, '.cursor'));

  const block = buildRule({ account: 'tester', visibility: 'public' });
  const results = installRule({ selectedIds: ['claude', 'cursor', 'qwen'], home, block });
  const actions = Object.fromEntries(results.map((result) => [`${result.agentId}:${result.relPath}`, result.action]));

  assert.equal(actions['claude:.claude/CLAUDE.md'], 'appended');
  assert.equal(actions['cursor:.cursor/rules/github-publish.mdc'], 'created');
  assert.equal(actions['qwen:.qwen/AGENTS.md'], 'created');
  assert.equal(actions['qwen:.qwen/QWEN.md'], 'created');

  const claudeText = fs.readFileSync(claudeFile, 'utf8');
  assert.ok(claudeText.startsWith('# My rules\n\nKeep this line.\n\n'));
  assert.equal((claudeText.match(/github-publish:start/g) || []).length, 1);

  const mdc = fs.readFileSync(path.join(home, '.cursor', 'rules', 'github-publish.mdc'), 'utf8');
  assert.ok(mdc.startsWith('---\n'));
  assert.match(mdc, /alwaysApply: true/);
  assert.ok(mdc.includes(block));

  assert.equal(fs.existsSync(path.join(home, '.codex', 'AGENTS.md')), false);

  const status = ruleStatus({ home });
  const byId = Object.fromEntries(status.map((entry) => [entry.id, entry]));
  assert.equal(byId.claude.installed, true);
  assert.equal(byId.cursor.installed, true);
  assert.equal(byId.qwen.installed, true);
  assert.equal(byId.codex.installed, false);
  assert.equal(byId.windsurf.installed, false);
});

test('re-installing the same block is idempotent and a new block updates in place', (t) => {
  const home = makeHome(t);
  fs.mkdirSync(path.join(home, '.claude'));
  fs.mkdirSync(path.join(home, '.cursor'));
  const publicBlock = buildRule({ account: 'tester', visibility: 'public' });
  const privateBlock = buildRule({ account: 'tester', visibility: 'private' });

  installRule({ selectedIds: ['claude', 'cursor'], home, block: publicBlock });
  const again = installRule({ selectedIds: ['claude', 'cursor'], home, block: publicBlock });
  assert.deepEqual(again.map((result) => result.action), ['unchanged', 'unchanged']);

  const updated = installRule({ selectedIds: ['claude', 'cursor'], home, block: privateBlock, visibility: 'private' });
  assert.deepEqual(updated.map((result) => result.action), ['updated', 'updated']);

  const claudeText = fs.readFileSync(path.join(home, '.claude', 'CLAUDE.md'), 'utf8');
  assert.equal((claudeText.match(/github-publish:start/g) || []).length, 1);
  assert.match(claudeText, /New repos default to private/);
  assert.doesNotMatch(claudeText, /New repos default to public/);

  const mdc = fs.readFileSync(path.join(home, '.cursor', 'rules', 'github-publish.mdc'), 'utf8');
  assert.match(mdc, /private repos by default/);
  assert.equal((mdc.match(/github-publish:start/g) || []).length, 1);
});

test('installRule dry run reports changes without writing files', (t) => {
  const home = makeHome(t);
  fs.mkdirSync(path.join(home, '.claude'));
  const block = buildRule({ account: 'tester' });
  const results = installRule({ selectedIds: ['claude', 'cursor'], home, block, dryRun: true });
  assert.deepEqual(results.map((result) => result.action), ['created', 'created']);
  assert.equal(fs.existsSync(path.join(home, '.claude', 'CLAUDE.md')), false);
  assert.equal(fs.existsSync(path.join(home, '.cursor', 'rules', 'github-publish.mdc')), false);
});

test('uninstallRule removes the block, preserves user content, and deletes dedicated rule files', (t) => {
  const home = makeHome(t);
  const claudeFile = path.join(home, '.claude', 'CLAUDE.md');
  fs.mkdirSync(path.dirname(claudeFile), { recursive: true });
  fs.writeFileSync(claudeFile, '# My rules\n\nKeep this line.\n');
  fs.mkdirSync(path.join(home, '.cursor'));
  const block = buildRule({ account: 'tester' });
  installRule({ selectedIds: ['claude', 'cursor', 'qwen'], home, block });

  const results = uninstallRule({ selectedIds: ['claude', 'cursor', 'qwen'], home });
  const actions = results.map((result) => `${result.agentId}:${result.relPath}:${result.action}`);
  assert.deepEqual(actions, [
    'claude:.claude/CLAUDE.md:updated',
    'cursor:.cursor/rules/github-publish.mdc:deleted',
    'qwen:.qwen/AGENTS.md:deleted',
    'qwen:.qwen/QWEN.md:deleted',
  ]);

  const claudeText = fs.readFileSync(claudeFile, 'utf8');
  assert.equal(claudeText, '# My rules\n\nKeep this line.\n');
  assert.equal(hasBlock(claudeText), false);
  assert.equal(fs.existsSync(path.join(home, '.cursor', 'rules', 'github-publish.mdc')), false);
  assert.equal(fs.existsSync(path.join(home, '.qwen', 'AGENTS.md')), false);
  assert.equal(fs.existsSync(path.join(home, '.qwen', 'QWEN.md')), false);

  const second = uninstallRule({ selectedIds: ['claude', 'cursor', 'qwen'], home });
  assert.deepEqual(second.map((result) => result.action), ['absent', 'absent', 'absent', 'absent']);
});

test('uninstallRule keeps a file that had a rule block plus user content after the block', (t) => {
  const home = makeHome(t);
  fs.mkdirSync(path.join(home, '.claude'));
  const block = buildRule({ account: 'tester' });
  installRule({ selectedIds: ['claude'], home, block });
  const claudeFile = path.join(home, '.claude', 'CLAUDE.md');
  fs.appendFileSync(claudeFile, '\n# Trailing user note\n');
  const results = uninstallRule({ selectedIds: ['claude'], home });
  assert.equal(results[0].action, 'updated');
  assert.equal(fs.readFileSync(claudeFile, 'utf8'), '# Trailing user note\n');
});

test('project scope installs into project instruction files and uninstalls cleanly', (t) => {
  const root = makeHome(t);
  const block = buildRule({ account: 'tester' });

  const results = installRule({ selectedIds: ['claude', 'cursor', 'codex', 'qwen'], home: root, scope: 'project', block });
  const actions = Object.fromEntries(results.map((result) => [`${result.agentId}:${result.relPath}`, result.action]));
  assert.equal(actions['claude:CLAUDE.md'], 'created');
  assert.equal(actions['cursor:.cursor/rules/github-publish.mdc'], 'created');
  assert.equal(actions['codex:AGENTS.md'], 'created');
  assert.equal(actions['qwen:QWEN.md'], 'created');
  assert.equal(results.length, 4, 'shared AGENTS.md target is written once');

  assert.equal(fs.existsSync(path.join(root, '.claude', 'CLAUDE.md')), false, 'no global config written in project scope');
  assert.ok(fs.existsSync(path.join(root, 'AGENTS.md')));
  assert.ok(fs.existsSync(path.join(root, '.cursor', 'rules', 'github-publish.mdc')));

  const status = Object.fromEntries(ruleStatus({ home: root, scope: 'project' }).map((entry) => [entry.id, entry]));
  assert.equal(status.claude.installed, true);
  assert.equal(status.codex.installed, true);
  assert.equal(status.gemini.installed, false);

  const removed = uninstallRule({ selectedIds: ['claude', 'cursor', 'codex', 'qwen'], home: root, scope: 'project' });
  assert.deepEqual(removed.map((result) => result.action), ['deleted', 'deleted', 'deleted', 'deleted']);
  assert.equal(fs.existsSync(path.join(root, 'CLAUDE.md')), false);
  assert.equal(fs.existsSync(path.join(root, 'AGENTS.md')), false);
  assert.equal(fs.existsSync(path.join(root, '.cursor', 'rules', 'github-publish.mdc')), false);
});

test('installRule rejects unknown agent ids', (t) => {
  const home = makeHome(t);
  assert.throws(() => installRule({ selectedIds: ['nope'], home, block: buildRule({}) }), /Unknown agent id: nope/);
});
