import test from 'node:test';
import assert from 'node:assert/strict';
import { PassThrough } from 'node:stream';
import { createSelectionState, multiSelect, reduceKey } from '../src/prompt.js';

const OPTIONS = [
  { id: 'claude', label: 'Claude Code (claude)', hint: 'detected', checked: true },
  { id: 'cursor', label: 'Cursor (cursor)', hint: 'detected', checked: true },
  { id: 'codex', label: 'OpenAI Codex (codex)', hint: 'not detected', checked: false },
];

test('reduceKey moves the cursor with wrapping and supports j/k', () => {
  const state = createSelectionState(OPTIONS);
  const down = reduceKey(state, { name: 'down' });
  assert.equal(down.state.cursor, 1);
  const wrapped = reduceKey(reduceKey(reduceKey(state, { name: 'down' }).state, { name: 'down' }).state, { name: 'down' });
  assert.equal(wrapped.state.cursor, 0);
  assert.equal(reduceKey(state, { name: 'up' }).state.cursor, 2);
  assert.equal(reduceKey(state, { name: 'j' }).state.cursor, 1);
  assert.equal(reduceKey(state, { name: 'k' }).state.cursor, 2);
});

test('reduceKey toggles with space, toggles all with a, and confirms with enter', () => {
  const state = createSelectionState(OPTIONS);
  const toggled = reduceKey(state, { name: 'space' });
  assert.equal(toggled.state.items[0].checked, false);
  assert.equal(toggled.state.items[1].checked, true);

  const spaceChar = reduceKey(state, { name: '', sequence: ' ' });
  assert.equal(spaceChar.state.items[0].checked, false);

  const none = { cursor: 0, items: OPTIONS.map((option) => ({ ...option, checked: false })) };
  const all = reduceKey(none, { name: 'a' });
  assert.deepEqual(all.state.items.map((item) => item.checked), [true, true, true]);
  const cleared = reduceKey(all.state, { name: 'a' });
  assert.deepEqual(cleared.state.items.map((item) => item.checked), [false, false, false]);

  const confirmed = reduceKey(state, { name: 'return' });
  assert.equal(confirmed.done, true);
  assert.equal(confirmed.cancelled, false);
});

test('reduceKey cancels on ctrl+c and escape', () => {
  const state = createSelectionState(OPTIONS);
  assert.equal(reduceKey(state, { name: 'c', ctrl: true }).cancelled, true);
  assert.equal(reduceKey(state, { name: 'escape' }).cancelled, true);
});

test('multiSelect returns checked ids when input is not a TTY', async () => {
  const input = new PassThrough();
  const output = new PassThrough();
  const selected = await multiSelect({ message: 'Pick', options: OPTIONS, input, output });
  assert.deepEqual(selected, ['claude', 'cursor']);
});

test('multiSelect handles arrows, space toggle, and enter on a TTY stream', async () => {
  const input = new PassThrough();
  input.isTTY = true;
  input.setRawMode = () => {};
  const chunks = [];
  const output = {
    isTTY: true,
    write(chunk) {
      chunks.push(chunk);
      return true;
    },
  };

  const pending = multiSelect({ message: 'Pick agents', options: OPTIONS, input, output });
  await new Promise((resolve) => setImmediate(resolve));
  input.write('\x1b[B'); // down to cursor
  input.write(' '); // uncheck cursor
  input.write('\x1b[B'); // down to codex
  input.write(' '); // check codex
  input.write('\r'); // confirm
  const selected = await pending;

  assert.deepEqual(selected, ['claude', 'codex']);
  const rendered = chunks.join('').replace(/\x1b\[[0-9;]*m/g, '');
  assert.match(rendered, /Pick agents/);
  assert.match(rendered, /\[x\] Claude Code/);
  assert.match(rendered, /\[ \] Cursor/);
  assert.match(rendered, /\[x\] OpenAI Codex/);
});

test('multiSelect resolves null on ctrl+c', async () => {
  const input = new PassThrough();
  input.isTTY = true;
  input.setRawMode = () => {};
  const output = { isTTY: true, write: () => true };
  const pending = multiSelect({ message: 'Pick', options: OPTIONS, input, output });
  await new Promise((resolve) => setImmediate(resolve));
  input.write('\x03');
  const selected = await pending;
  assert.equal(selected, null);
});
