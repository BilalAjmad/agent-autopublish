import fs from 'node:fs';
import path from 'node:path';
import { AGENTS, getAgent, validateAgentIds } from './agents.js';
import { resolveHomePath } from './detect.js';
import { hasBlock, removeBlock, ruleFileContent, upsertBlock } from './rule.js';

function ensureParent(filePath) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
}

function readIfExists(filePath) {
  try {
    return fs.readFileSync(filePath, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

function buildTargets(selectedIds, home) {
  const seen = new Set();
  const targets = [];
  for (const id of selectedIds) {
    const agent = getAgent(id);
    for (const target of agent.targets) {
      const fullPath = resolveHomePath(home, target.path);
      const key = `${target.type}:${fullPath}`;
      if (seen.has(key)) continue;
      seen.add(key);
      targets.push({ agentId: agent.id, agentName: agent.name, type: target.type, relPath: target.path, fullPath });
    }
  }
  return targets;
}

export function installRule({ selectedIds, home, block, visibility = 'public', dryRun = false }) {
  validateAgentIds(selectedIds);
  const targets = buildTargets(selectedIds, home);
  const results = [];

  for (const target of targets) {
    const result = {
      agentId: target.agentId,
      agentName: target.agentName,
      type: target.type,
      path: target.fullPath,
      relPath: target.relPath,
    };
    try {
      if (target.type === 'append') {
        const existing = readIfExists(target.fullPath);
        if (existing === null) {
          if (!dryRun) {
            ensureParent(target.fullPath);
            fs.writeFileSync(target.fullPath, `${block.trim()}\n`, 'utf8');
          }
          result.action = 'created';
        } else {
          const next = upsertBlock(existing, block);
          if (next.action === 'unchanged') {
            result.action = 'unchanged';
          } else {
            if (!dryRun) fs.writeFileSync(target.fullPath, next.content, 'utf8');
            result.action = next.action === 'updated' ? 'updated' : 'appended';
          }
        }
      } else {
        const content = ruleFileContent({ block, filePath: target.fullPath, visibility });
        const existing = readIfExists(target.fullPath);
        if (existing === content) {
          result.action = 'unchanged';
        } else {
          if (!dryRun) {
            ensureParent(target.fullPath);
            fs.writeFileSync(target.fullPath, content, 'utf8');
          }
          result.action = existing === null ? 'created' : 'updated';
        }
      }
    } catch (error) {
      result.action = 'error';
      result.error = error.message;
    }
    results.push(result);
  }

  return results;
}

export function uninstallRule({ selectedIds, home, dryRun = false }) {
  validateAgentIds(selectedIds);
  const targets = buildTargets(selectedIds, home);
  const results = [];

  for (const target of targets) {
    const result = {
      agentId: target.agentId,
      agentName: target.agentName,
      type: target.type,
      path: target.fullPath,
      relPath: target.relPath,
    };
    try {
      const existing = readIfExists(target.fullPath);
      if (existing === null) {
        result.action = 'absent';
      } else if (target.type === 'append') {
        const next = removeBlock(existing);
        if (!next.removed) {
          result.action = 'absent';
        } else if (next.content.trim().length === 0) {
          if (!dryRun) fs.unlinkSync(target.fullPath);
          result.action = 'deleted';
        } else {
          if (!dryRun) fs.writeFileSync(target.fullPath, next.content, 'utf8');
          result.action = 'updated';
        }
      } else {
        if (!dryRun) fs.unlinkSync(target.fullPath);
        result.action = 'deleted';
      }
    } catch (error) {
      result.action = 'error';
      result.error = error.message;
    }
    results.push(result);
  }

  return results;
}

export function targetInstalled(target, home) {
  const fullPath = resolveHomePath(home, target.path);
  const existing = readIfExists(fullPath);
  return existing !== null && hasBlock(existing);
}

export function ruleStatus({ home, selectedIds = AGENTS.map((agent) => agent.id) }) {
  validateAgentIds(selectedIds);
  return selectedIds.map((id) => {
    const agent = getAgent(id);
    const targets = agent.targets.map((target) => ({
      type: target.type,
      relPath: target.path,
      path: resolveHomePath(home, target.path),
      installed: targetInstalled(target, home),
    }));
    return {
      id: agent.id,
      name: agent.name,
      installed: targets.length > 0 && targets.every((target) => target.installed),
      targets,
    };
  });
}
