import fs from 'node:fs';
import path from 'node:path';
import { AGENTS } from './agents.js';

export function resolveHomePath(home, relPath) {
  return path.join(home, ...relPath.split('/'));
}

export function findBinary(bin, env = process.env, platform = process.platform) {
  const pathValue = env.PATH ?? env.Path ?? env.path ?? '';
  const dirs = pathValue.split(path.delimiter).filter(Boolean);
  const exts = platform === 'win32' ? ['', '.cmd', '.exe', '.bat', '.ps1'] : [''];
  for (const dir of dirs) {
    for (const ext of exts) {
      const candidate = path.join(dir, bin + ext);
      try {
        if (fs.statSync(candidate).isFile()) return candidate;
      } catch {
        // not in this PATH entry
      }
    }
  }
  return null;
}

export function detectAgent(agent, { home, env = process.env, platform = process.platform }) {
  const reasons = [];
  for (const rel of agent.detectDirs || []) {
    const full = resolveHomePath(home, rel);
    try {
      if (fs.statSync(full).isDirectory()) reasons.push(`~/${rel}`);
    } catch {
      // not present
    }
  }
  for (const rel of agent.detectFiles || []) {
    const full = resolveHomePath(home, rel);
    try {
      if (fs.statSync(full).isFile()) reasons.push(`~/${rel}`);
    } catch {
      // not present
    }
  }
  for (const bin of agent.bins || []) {
    const found = findBinary(bin, env, platform);
    if (found) {
      reasons.push(`bin ${bin}`);
      break;
    }
  }
  return { id: agent.id, name: agent.name, detected: reasons.length > 0, reasons };
}

export function detectAgents({ home, env = process.env, platform = process.platform, agents = AGENTS }) {
  return agents.map((agent) => detectAgent(agent, { home, env, platform }));
}
