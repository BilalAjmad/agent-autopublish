import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AGENTS, parseAgentList, validateAgentIds } from './agents.js';
import { detectAgents } from './detect.js';
import { detectGitHub } from './github.js';
import { installRule, ruleStatus, uninstallRule } from './install.js';
import { buildRule } from './rule.js';
import { multiSelect } from './prompt.js';

const pkgPath = fileURLToPath(new URL('../package.json', import.meta.url));
export const VERSION = JSON.parse(fs.readFileSync(pkgPath, 'utf8')).version;

export class CliError extends Error {}

export const HELP_TEXT = `agent-autopublish v${VERSION}
Install the GitHub Auto-Publish Rule into every AI coding agent on your machine.

USAGE
  agent-autopublish [install] [options]
  agent-autopublish status [options]
  agent-autopublish uninstall [options]
  agent-autopublish list [options]
  agent-autopublish help

COMMANDS
  install     (default) Detect agents, let you pick them, install the rule
  status      Show detected agents, GitHub CLI auth, and rule installation status
  uninstall   Remove the rule from selected agents
  list        List all supported agents and whether they are detected
  help        Show this help

OPTIONS
  --agents <ids>        Comma-separated agent ids (non-interactive)
  --all                 Select all supported agents
  -y, --yes             Accept detected/installed agents without prompting
  --visibility <type>   Default repo visibility in the rule: public (default) or private
  --public              Shorthand for --visibility public
  --private             Shorthand for --visibility private
  --account <user>      GitHub username written into the rule (default: detected via gh)
  --home <dir>          Override the home directory (useful for testing)
  --project [dir]       Install project-level rule files inside a repository instead of global agent config; defaults to the current directory
  --dry-run             Show what would change without writing files
  --json                Print machine-readable JSON
  -h, --help            Show help
  -v, --version         Show version

EXAMPLES
  npx github:BilalAjmad/agent-autopublish install
  npx github:BilalAjmad/agent-autopublish install --yes
  npx github:BilalAjmad/agent-autopublish install --agents claude,cursor,codex --account myuser
  npx github:BilalAjmad/agent-autopublish install --project . --agents claude,cursor --yes
  npx github:BilalAjmad/agent-autopublish status
  npx github:BilalAjmad/agent-autopublish uninstall --agents cursor
`;

const COMMANDS = new Set(['install', 'status', 'doctor', 'uninstall', 'list', 'help']);

export function parseArgs(argv) {
  const opts = {
    command: null,
    agents: null,
    all: false,
    yes: false,
    visibility: 'public',
    account: null,
    home: null,
    project: null,
    dryRun: false,
    json: false,
    help: false,
    version: false,
  };
  let command = null;

  const takeValue = (token, name, index) => {
    if (token.startsWith(`${name}=`)) {
      const value = token.slice(name.length + 1);
      if (!value) throw new CliError(`${name} requires a value`);
      return { value, nextIndex: index };
    }
    const value = argv[index + 1];
    if (!value || value.startsWith('-')) throw new CliError(`${name} requires a value`);
    return { value, nextIndex: index + 1 };
  };

  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token === '-h' || token === '--help') { opts.help = true; continue; }
    if (token === '-v' || token === '--version') { opts.version = true; continue; }
    if (token === '-y' || token === '--yes') { opts.yes = true; continue; }
    if (token === '--all') { opts.all = true; continue; }
    if (token === '--dry-run') { opts.dryRun = true; continue; }
    if (token === '--json') { opts.json = true; continue; }
    if (token === '--public') { opts.visibility = 'public'; continue; }
    if (token === '--private') { opts.visibility = 'private'; continue; }

    if (token === '--agents' || token.startsWith('--agents=')) {
      const { value, nextIndex } = takeValue(token, '--agents', i);
      opts.agents = parseAgentList(value);
      i = nextIndex;
      continue;
    }
    if (token === '--visibility' || token.startsWith('--visibility=')) {
      const { value, nextIndex } = takeValue(token, '--visibility', i);
      if (value !== 'public' && value !== 'private') {
        throw new CliError('--visibility must be "public" or "private"');
      }
      opts.visibility = value;
      i = nextIndex;
      continue;
    }
    if (token === '--account' || token.startsWith('--account=')) {
      const { value, nextIndex } = takeValue(token, '--account', i);
      opts.account = value.replace(/^@/, '');
      if (!/^[A-Za-z0-9-]+$/.test(opts.account)) throw new CliError('--account must be a valid GitHub username');
      i = nextIndex;
      continue;
    }
    if (token === '--home' || token.startsWith('--home=')) {
      const { value, nextIndex } = takeValue(token, '--home', i);
      opts.home = value;
      i = nextIndex;
      continue;
    }
    if (token === '--project' || token.startsWith('--project=')) {
      if (token.startsWith('--project=')) {
        opts.project = token.slice('--project='.length) || '.';
      } else {
        const next = argv[i + 1];
        if (next && !next.startsWith('-')) {
          opts.project = next;
          i++;
        } else {
          opts.project = '.';
        }
      }
      continue;
    }
    if (token.startsWith('-')) throw new CliError(`Unknown option: ${token}`);
    if (!command) {
      if (!COMMANDS.has(token)) throw new CliError(`Unknown command: ${token}. Run "agent-autopublish help".`);
      command = token;
    } else {
      throw new CliError(`Unexpected argument: ${token}`);
    }
  }

  if (command === 'doctor') command = 'status';
  if (command === 'help') opts.help = true;
  opts.command = command || 'install';
  if (opts.help || opts.version) opts.command = command || 'help';
  return opts;
}

function formatHomePath(home, fullPath) {
  const rel = path.relative(home, fullPath);
  if (rel && !rel.startsWith('..') && !path.isAbsolute(rel)) {
    return `~/${rel.split(path.sep).join('/')}`;
  }
  return fullPath;
}

function pad(value, width) {
  return String(value).padEnd(width);
}

function renderTable(headers, rows) {
  const widths = headers.map((header, column) => Math.max(header.length, ...rows.map((row) => String(row[column] ?? '').length)));
  const line = (cells) => cells.map((cell, column) => pad(cell ?? '', widths[column])).join('  ').trimEnd();
  const output = [line(headers), line(widths.map((width) => '-'.repeat(width)))];
  for (const row of rows) output.push(line(row));
  return `${output.join('\n')}\n`;
}

function describeGitHub(github) {
  if (!github.ghInstalled) return 'not found (install from https://cli.github.com and run "gh auth login")';
  if (!github.authenticated) return 'installed, not authenticated (run "gh auth login")';
  return `authenticated as ${github.account}`;
}

function resolveHome(opts) {
  const home = path.resolve(opts.home || os.homedir());
  let stat;
  try {
    stat = fs.statSync(home);
  } catch {
    throw new CliError(`Home directory does not exist: ${home}`);
  }
  if (!stat.isDirectory()) throw new CliError(`Home path is not a directory: ${home}`);
  return home;
}

function resolveProject(opts) {
  if (opts.project === null) return null;
  const project = path.resolve(opts.project);
  let stat;
  try {
    stat = fs.statSync(project);
  } catch {
    throw new CliError(`Project directory does not exist: ${project}`);
  }
  if (!stat.isDirectory()) throw new CliError(`Project path is not a directory: ${project}`);
  return project;
}

function describeLocation({ scope, project, home }) {
  return scope === 'project' ? `Project: ${project}` : `Home: ${home}`;
}

function assertKnownAgents(ids) {
  try {
    validateAgentIds(ids);
  } catch (error) {
    throw new CliError(error.message);
  }
}

async function pickAgents({ message, detected, statusMap, mode, opts, ctx }) {
  const rows = detected.map((entry) => {
    const installed = statusMap ? statusMap.get(entry.id).installed : false;
    let hint;
    if (mode === 'uninstall') hint = installed ? 'rule installed' : entry.detected ? 'detected, no rule' : 'not detected';
    else hint = entry.detected ? `detected (${entry.reasons.slice(0, 1).join(', ')})` : 'not detected - select to install anyway';
    return {
      id: entry.id,
      label: `${entry.name} (${entry.id})`,
      hint,
      checked: mode === 'uninstall' ? installed : ctx.scope === 'project' ? true : entry.detected,
    };
  });
  return multiSelect({ message, options: rows, input: ctx.stdin, output: ctx.stdout });
}

async function runInstall(opts, ctx) {
  const { home, base, scope, project, stdout, stderr } = ctx;
  const detected = detectAgents({ home, env: ctx.env, platform: ctx.platform });
  const detectedIds = detected.filter((entry) => entry.detected).map((entry) => entry.id);
  const defaultIds = scope === 'project' ? AGENTS.map((agent) => agent.id) : detectedIds;
  const github = detectGitHub({ env: ctx.env, runner: ctx.githubRunner });

  let selected;
  if (opts.agents) {
    selected = opts.agents;
    assertKnownAgents(selected);
  } else if (opts.all) {
    selected = AGENTS.map((agent) => agent.id);
  } else if (opts.yes || !ctx.stdin.isTTY) {
    selected = defaultIds;
  } else {
    stdout.write('\nagent-autopublish installer\n');
    stdout.write(`${describeLocation(ctx)}\n`);
    stdout.write(`GitHub CLI: ${describeGitHub(github)}\n`);
    stdout.write(scope === 'project'
      ? `Project mode: all ${AGENTS.length} agents pre-selected; project files are shared across the repo. Toggle any with space.\n\n`
      : `Detected ${detectedIds.length} of ${AGENTS.length} supported agents (pre-selected). Toggle any with space.\n\n`);
    const picked = await pickAgents({
      message: 'Select agents to install the GitHub Auto-Publish Rule:',
      detected,
      mode: 'install',
      opts,
      ctx,
    });
    if (picked === null) {
      if (opts.json) stdout.write(`${JSON.stringify({ command: 'install', cancelled: true }, null, 2)}\n`);
      else stdout.write('Cancelled. No files were changed.\n');
      return 130;
    }
    selected = picked;
    if (!selected.length) {
      stderr.write('No agents selected. Nothing to install.\n');
      return 1;
    }
  }

  if (!selected.length) {
    const message = 'No agents detected. Use --all to install for every supported agent or --agents <ids> to pick manually.';
    if (opts.json) {
      stdout.write(`${JSON.stringify({ command: 'install', error: message, detected: detectedIds }, null, 2)}\n`);
    } else {
      stderr.write(`${message}\n`);
    }
    return 1;
  }

  const account = opts.account || github.account || '';
  const visibility = opts.visibility;
  const block = buildRule({ account, visibility });
  const results = installRule({ selectedIds: selected, home: base, block, visibility, scope, dryRun: opts.dryRun });

  if (opts.json) {
    stdout.write(`${JSON.stringify({
      command: 'install',
      scope,
      project,
      home,
      base,
      dryRun: opts.dryRun,
      visibility,
      account: account || null,
      github,
      selected,
      results,
    }, null, 2)}\n`);
  } else {
    stdout.write(`\nGitHub Auto-Publish Rule ${opts.dryRun ? '(dry run) ' : ''}installed for ${selected.length} agent${selected.length === 1 ? '' : 's'}:\n`);
    for (const result of results) {
      stdout.write(`  ${pad(result.action, 10)} ${formatHomePath(base, result.path)}  [${result.agentId}]\n`);
      if (result.action === 'error') stderr.write(`    error: ${result.error}\n`);
    }
    stdout.write(`\nGitHub CLI: ${describeGitHub(github)}\n`);
    stdout.write(`Scope: ${scope}${scope === 'project' ? ` (${project})` : ''}\n`);
    stdout.write(`Account written to rule: ${account || '(not detected - rule uses gh api user -q .login)'}\n`);
    stdout.write(`Default repo visibility: ${visibility}\n`);
    stdout.write('\nDone. Next: open any project with your AI agent and start building.\n');
  }

  return results.some((result) => result.action === 'error') ? 1 : 0;
}

async function runStatus(opts, ctx) {
  const { home, base, scope, project, stdout } = ctx;
  const detected = detectAgents({ home, env: ctx.env, platform: ctx.platform });
  const selectedIds = opts.agents || AGENTS.map((agent) => agent.id);
  assertKnownAgents(selectedIds);
  const statuses = ruleStatus({ home: base, selectedIds, scope });
  const detectedById = new Map(detected.map((entry) => [entry.id, entry]));
  const github = detectGitHub({ env: ctx.env, runner: ctx.githubRunner });

  const rows = statuses.map((status) => {
    const detection = detectedById.get(status.id);
    return {
      id: status.id,
      name: status.name,
      detected: detection.detected,
      reasons: detection.reasons,
      installed: status.installed,
      targets: status.targets.map((target) => ({
        relPath: target.relPath,
        path: target.path,
        installed: target.installed,
      })),
    };
  });

  if (opts.json) {
    stdout.write(`${JSON.stringify({ command: 'status', scope, project, home, base, github, agents: rows }, null, 2)}\n`);
    return 0;
  }

  stdout.write(`${describeLocation(ctx)}\n`);
  stdout.write(`Detected: ${rows.filter((row) => row.detected).length} of ${rows.length} agents\n`);
  stdout.write(`Rule installed: ${rows.filter((row) => row.installed).length} of ${rows.length} agents\n\n`);
  const tableRows = rows.map((row) => [
    row.name,
    row.detected ? 'yes' : 'no',
    row.installed ? 'yes' : 'no',
    row.targets.map((target) => `${target.installed ? '[x]' : '[ ]'} ${formatHomePath(base, target.path)}`).join(', '),
  ]);
  stdout.write(renderTable(['Agent', 'Detected', 'Installed', 'Rule files'], tableRows));
  stdout.write(`\nGitHub CLI: ${describeGitHub(github)}\n`);
  return 0;
}

async function runUninstall(opts, ctx) {
  const { home, base, scope, project, stdout, stderr } = ctx;
  const detected = detectAgents({ home, env: ctx.env, platform: ctx.platform });
  const statuses = ruleStatus({ home: base, scope });
  const statusMap = new Map(statuses.map((status) => [status.id, status]));
  const installedIds = statuses.filter((status) => status.installed).map((status) => status.id);

  let selected;
  if (opts.agents) {
    selected = opts.agents;
    assertKnownAgents(selected);
  } else if (opts.all) {
    selected = AGENTS.map((agent) => agent.id);
  } else if (opts.yes || !ctx.stdin.isTTY) {
    selected = installedIds;
  } else {
    stdout.write('\nagent-autopublish uninstaller\n');
    stdout.write(`${describeLocation(ctx)}\n`);
    stdout.write(`Rule installed for ${installedIds.length} of ${AGENTS.length} supported agents (pre-selected). Toggle any with space.\n\n`);
    const picked = await pickAgents({
      message: 'Select agents to remove the GitHub Auto-Publish Rule from:',
      detected,
      statusMap,
      mode: 'uninstall',
      opts,
      ctx,
    });
    if (picked === null) {
      if (opts.json) stdout.write(`${JSON.stringify({ command: 'uninstall', cancelled: true }, null, 2)}\n`);
      else stdout.write('Cancelled. No files were changed.\n');
      return 130;
    }
    selected = picked;
  }

  if (!selected.length) {
    if (opts.json) stdout.write(`${JSON.stringify({ command: 'uninstall', scope, project, home, base, results: [], dryRun: opts.dryRun }, null, 2)}\n`);
    else stdout.write('Nothing to uninstall: the rule is not installed for any agent.\n');
    return 0;
  }

  const results = uninstallRule({ selectedIds: selected, home: base, scope, dryRun: opts.dryRun });
  if (opts.json) {
    stdout.write(`${JSON.stringify({ command: 'uninstall', scope, project, home, base, dryRun: opts.dryRun, selected, results }, null, 2)}\n`);
  } else {
    stdout.write(`\nGitHub Auto-Publish Rule ${opts.dryRun ? '(dry run) ' : ''}uninstall:\n`);
    for (const result of results) {
      stdout.write(`  ${pad(result.action, 10)} ${formatHomePath(base, result.path)}  [${result.agentId}]\n`);
      if (result.action === 'error') stderr.write(`    error: ${result.error}\n`);
    }
  }
  return results.some((result) => result.action === 'error') ? 1 : 0;
}

async function runList(opts, ctx) {
  const { home, stdout } = ctx;
  const detected = detectAgents({ home, env: ctx.env, platform: ctx.platform });
  const rows = detected.map((entry) => {
    const agent = AGENTS.find((item) => item.id === entry.id);
    return {
      id: entry.id,
      name: entry.name,
      detected: entry.detected,
      reasons: entry.reasons,
      targets: agent.targets.map((target) => target.path),
    };
  });

  if (opts.json) {
    stdout.write(`${JSON.stringify({ command: 'list', home, agents: rows }, null, 2)}\n`);
    return 0;
  }

  stdout.write(`Home: ${home}\n\n`);
  const tableRows = rows.map((row) => [
    row.id,
    row.name,
    row.detected ? 'yes' : 'no',
    row.reasons.length ? row.reasons.join(', ') : '-',
    row.targets.join(', '),
  ]);
  stdout.write(renderTable(['ID', 'Agent', 'Detected', 'Evidence', 'Rule target(s)'], tableRows));
  return 0;
}

export async function run(argv, io = {}) {
  const opts = parseArgs(argv);
  if (opts.help) {
    (io.stdout || process.stdout).write(HELP_TEXT);
    return 0;
  }
  if (opts.version) {
    (io.stdout || process.stdout).write(`${VERSION}\n`);
    return 0;
  }

  const home = resolveHome(opts);
  const project = resolveProject(opts);
  const scope = project ? 'project' : 'global';
  const base = project || home;

  const ctx = {
    home,
    project,
    scope,
    base,
    stdin: io.stdin || process.stdin,
    stdout: io.stdout || process.stdout,
    stderr: io.stderr || process.stderr,
    env: io.env || process.env,
    platform: io.platform || process.platform,
    githubRunner: io.githubRunner,
  };

  if (opts.command === 'status') return runStatus(opts, ctx);
  if (opts.command === 'uninstall') return runUninstall(opts, ctx);
  if (opts.command === 'list') return runList(opts, ctx);
  return runInstall(opts, ctx);
}

export async function main(argv = process.argv.slice(2), io = {}) {
  try {
    return await run(argv, io);
  } catch (error) {
    const stderr = io.stderr || process.stderr;
    stderr.write(`Error: ${error.message}\n`);
    return 1;
  }
}
