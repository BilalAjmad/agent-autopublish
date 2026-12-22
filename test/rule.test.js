import test from 'node:test';
import assert from 'node:assert/strict';
import {
  END_MARKER,
  START_MARKER,
  buildRule,
  hasBlock,
  removeBlock,
  ruleFileContent,
  upsertBlock,
} from '../src/rule.js';

test('buildRule renders public rule with account and percentage example', () => {
  const block = buildRule({ account: 'octocat', visibility: 'public' });
  assert.ok(block.startsWith(START_MARKER));
  assert.ok(block.endsWith(END_MARKER));
  assert.match(block, /`octocat`/);
  assert.match(block, /Create the repo first/);
  assert.match(block, /gh repo create <kebab-case-name> --public --source \. --push/);
  assert.match(block, /New repos default to public/);
  assert.match(block, /\*\*Progress: 49% complete\*\* \(12 of 25 tasks done\)/);
  assert.match(block, /Show the exact completion % in the README/);
});

test('buildRule switches to private when visibility is private', () => {
  const block = buildRule({ account: 'octocat', visibility: 'private' });
  assert.match(block, /gh repo create <kebab-case-name> --private --source \. --push/);
  assert.match(block, /New repos default to private/);
  assert.match(block, /Use `--public` only when the user explicitly says so/);
});

test('buildRule falls back to gh api user when no account is given', () => {
  const block = buildRule({});
  assert.match(block, /gh api user -q \.login/);
});

test('buildRule includes full secret and sensitive-file protection', () => {
  const block = buildRule({ account: 'octocat' });
  assert.match(block, /Security before every commit/);
  assert.match(block, /API keys/);
  assert.match(block, /\.env\*/);
  assert.match(block, /\*\.pem/);
  assert.match(block, /id_rsa\*/);
  assert.match(block, /rotate it immediately/);
  assert.match(block, /--no-verify/);
});

test('upsertBlock appends to existing content and preserves it', () => {
  const block = buildRule({ account: 'tester' });
  const original = '# My rules\n\nKeep this line.\n';
  const result = upsertBlock(original, block);
  assert.equal(result.action, 'appended');
  assert.ok(result.content.startsWith('# My rules\n\nKeep this line.\n\n'));
  assert.ok(result.content.includes(block));
  assert.equal(hasBlock(result.content), true);
});

test('upsertBlock creates clean content for an empty file', () => {
  const block = buildRule({ account: 'tester' });
  const result = upsertBlock('', block);
  assert.equal(result.action, 'appended');
  assert.equal(result.content, `${block}\n`);
});

test('upsertBlock updates the block in place without duplicating it', () => {
  const oldBlock = buildRule({ account: 'old', visibility: 'public' });
  const newBlock = buildRule({ account: 'new', visibility: 'private' });
  const start = upsertBlock('# Header\n', oldBlock);
  const updated = upsertBlock(start.content, newBlock);
  assert.equal(updated.action, 'updated');
  assert.equal((updated.content.match(/github-publish:start/g) || []).length, 1);
  assert.equal((updated.content.match(/github-publish:end/g) || []).length, 1);
  assert.ok(updated.content.startsWith('# Header\n'));
  assert.ok(updated.content.includes('`new`'));
  assert.ok(!updated.content.includes('`old`'));
});

test('upsertBlock reports unchanged when the block is identical', () => {
  const block = buildRule({ account: 'tester' });
  const first = upsertBlock('', block);
  const second = upsertBlock(first.content, block);
  assert.equal(second.action, 'unchanged');
  assert.equal(second.content, first.content);
});

test('removeBlock removes only the block and keeps surrounding content', () => {
  const block = buildRule({ account: 'tester' });
  const start = upsertBlock('# Before\n\n', block);
  const withAfter = `${start.content}\n# After\n`;
  const removed = removeBlock(withAfter);
  assert.equal(removed.removed, true);
  assert.equal(removed.content, '# Before\n\n# After\n');
  assert.equal(hasBlock(removed.content), false);
});

test('removeBlock returns an empty string when only the block exists', () => {
  const block = buildRule({ account: 'tester' });
  const removed = removeBlock(`${block}\n`);
  assert.equal(removed.removed, true);
  assert.equal(removed.content, '');
});

test('removeBlock leaves content untouched when there is no block', () => {
  const original = '# Nothing here\n';
  const removed = removeBlock(original);
  assert.equal(removed.removed, false);
  assert.equal(removed.content, original);
});

test('ruleFileContent adds Cursor frontmatter only for .mdc files', () => {
  const block = buildRule({ account: 'tester' });
  const mdc = ruleFileContent({ block, filePath: '/tmp/github-publish.mdc', visibility: 'public' });
  assert.ok(mdc.startsWith('---\n'));
  assert.match(mdc, /alwaysApply: true/);
  assert.match(mdc, /public repos by default/);
  assert.ok(mdc.includes(block));

  const md = ruleFileContent({ block, filePath: '/tmp/github-publish.md', visibility: 'public' });
  assert.equal(md, `${block}\n`);
});
