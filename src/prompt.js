import readline from 'node:readline';

export function createSelectionState(options) {
  return {
    cursor: 0,
    items: options.map((option) => ({ ...option, checked: option.checked ?? false })),
  };
}

export function reduceKey(state, key = {}) {
  const items = state.items;
  const count = items.length;
  const name = key.name || '';
  const next = { cursor: state.cursor, items: items.map((item) => ({ ...item })) };

  if ((key.ctrl && name === 'c') || name === 'escape') {
    return { state, done: false, cancelled: true };
  }
  if (name === 'return' || name === 'enter') {
    return { state, done: true, cancelled: false };
  }
  if (!count) return { state: next, done: false, cancelled: false };

  if (name === 'up' || name === 'k') {
    next.cursor = (next.cursor - 1 + count) % count;
  } else if (name === 'down' || name === 'j') {
    next.cursor = (next.cursor + 1) % count;
  } else if (name === 'space' || key.sequence === ' ') {
    next.items[next.cursor].checked = !next.items[next.cursor].checked;
  } else if (name === 'a') {
    const allChecked = next.items.every((item) => item.checked);
    for (const item of next.items) item.checked = !allChecked;
  }
  return { state: next, done: false, cancelled: false };
}

function color(code, text, enabled) {
  return enabled ? `\x1b[${code}m${text}\x1b[0m` : text;
}

function renderLines(state, message, useColor) {
  const c = (code, text) => color(code, text, useColor);
  const lines = [c('1', message)];
  state.items.forEach((item, index) => {
    const active = index === state.cursor;
    const pointer = active ? c('36', '>') : ' ';
    const box = item.checked ? c('32', '[x]') : '[ ]';
    const label = active ? c('1', item.label) : item.label;
    const hint = item.hint ? `  ${c('2', `- ${item.hint}`)}` : '';
    lines.push(`${pointer} ${box} ${label}${hint}`);
  });
  const allChecked = state.items.length > 0 && state.items.every((item) => item.checked);
  const allKey = allChecked ? 'a uncheck all' : 'a check all';
  lines.push(c('2', `up/down move | space toggle | ${allKey} | enter confirm | ctrl+c cancel`));
  return lines;
}

export async function multiSelect({ message, options, input = process.stdin, output = process.stdout }) {
  if (!input.isTTY || !output.isTTY) {
    return options.filter((option) => option.checked).map((option) => option.id);
  }

  return new Promise((resolve) => {
    let state = createSelectionState(options);
    let linesDrawn = 0;
    let finished = false;
    const useColor = Boolean(output.isTTY);

    const clearDrawn = () => {
      if (linesDrawn > 0) output.write('\x1b[1A\x1b[2K'.repeat(linesDrawn));
      linesDrawn = 0;
    };

    const draw = () => {
      clearDrawn();
      const lines = renderLines(state, message, useColor);
      output.write(lines.map((line) => `${line}\n`).join(''));
      linesDrawn = lines.length;
    };

    const cleanup = () => {
      if (finished) return;
      finished = true;
      input.removeListener('keypress', onKeypress);
      if (typeof input.setRawMode === 'function') input.setRawMode(false);
      input.pause();
      clearDrawn();
      output.write('\n');
    };

    const onKeypress = (str, key = {}) => {
      const event = {
        name: key.name || '',
        ctrl: Boolean(key.ctrl),
        sequence: typeof str === 'string' ? str : '',
      };
      const outcome = reduceKey(state, event);
      if (outcome.cancelled) {
        cleanup();
        resolve(null);
        return;
      }
      state = outcome.state;
      if (outcome.done) {
        const selected = state.items.filter((item) => item.checked).map((item) => item.id);
        cleanup();
        resolve(selected);
        return;
      }
      draw();
    };

    readline.emitKeypressEvents(input);
    if (typeof input.setRawMode === 'function') input.setRawMode(true);
    input.resume();
    draw();
    input.on('keypress', onKeypress);
  });
}
