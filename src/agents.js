export const AGENTS = [
  {
    id: 'opencode',
    name: 'OpenCode',
    detectDirs: ['.config/opencode', '.opencode'],
    bins: ['opencode'],
    targets: [{ type: 'append', path: '.config/opencode/AGENTS.md' }],
  },
  {
    id: 'claude',
    name: 'Claude Code',
    detectDirs: ['.claude'],
    bins: ['claude'],
    targets: [{ type: 'append', path: '.claude/CLAUDE.md' }],
  },
  {
    id: 'codex',
    name: 'OpenAI Codex',
    detectDirs: ['.codex'],
    bins: ['codex'],
    targets: [{ type: 'append', path: '.codex/AGENTS.md' }],
  },
  {
    id: 'gemini',
    name: 'Gemini CLI',
    detectDirs: ['.gemini'],
    bins: ['gemini'],
    targets: [{ type: 'append', path: '.gemini/GEMINI.md' }],
  },
  {
    id: 'antigravity',
    name: 'Google Antigravity',
    detectDirs: ['.gemini/antigravity', '.gemini/antigravity-cli', '.gemini/antigravity-ide', '.antigravity-ide'],
    bins: ['antigravity'],
    targets: [{ type: 'rule', path: '.gemini/rules/github-publish.md' }],
  },
  {
    id: 'qwen',
    name: 'Qwen Code',
    detectDirs: ['.qwen'],
    bins: ['qwen'],
    targets: [
      { type: 'append', path: '.qwen/AGENTS.md' },
      { type: 'append', path: '.qwen/QWEN.md' },
    ],
  },
  {
    id: 'copilot',
    name: 'GitHub Copilot CLI',
    detectDirs: ['.copilot'],
    bins: ['copilot'],
    targets: [{ type: 'append', path: '.copilot/AGENTS.md' }],
  },
  {
    id: 'cursor',
    name: 'Cursor',
    detectDirs: ['.cursor'],
    detectFiles: ['.cursorrules'],
    bins: ['cursor'],
    targets: [{ type: 'rule', path: '.cursor/rules/github-publish.mdc' }],
  },
  {
    id: 'windsurf',
    name: 'Windsurf',
    detectDirs: ['.windsurf', '.codeium/windsurf'],
    bins: ['windsurf'],
    targets: [
      { type: 'append', path: '.codeium/windsurf/memories/global_rules.md' },
      { type: 'rule', path: '.windsurf/rules/github-publish.md' },
    ],
  },
  {
    id: 'cline',
    name: 'Cline',
    detectDirs: ['.cline', '.clinerules'],
    bins: ['cline'],
    targets: [{ type: 'rule', path: '.cline/rules/github-publish.md' }],
  },
  {
    id: 'roo',
    name: 'Roo Code',
    detectDirs: ['.roo'],
    detectFiles: ['.roorules'],
    bins: ['roo'],
    targets: [{ type: 'rule', path: '.roo/rules/github-publish.md' }],
  },
  {
    id: 'kilocode',
    name: 'Kilo Code',
    detectDirs: ['.kilocode', '.kilo', '.config/kilo'],
    bins: ['kilo', 'kilocode'],
    targets: [
      { type: 'rule', path: '.kilocode/rules/github-publish.md' },
      { type: 'rule', path: '.kilo/rules/github-publish.md' },
      { type: 'append', path: '.config/kilo/AGENTS.md' },
    ],
  },
  {
    id: 'kiro',
    name: 'Kiro',
    detectDirs: ['.kiro'],
    bins: ['kiro'],
    targets: [{ type: 'rule', path: '.kiro/steering/github-publish.md' }],
  },
  {
    id: 'continue',
    name: 'Continue',
    detectDirs: ['.continue'],
    bins: ['cn'],
    targets: [{ type: 'rule', path: '.continue/rules/github-publish.md' }],
  },
  {
    id: 'amp',
    name: 'Amp',
    detectDirs: ['.config/amp'],
    bins: ['amp'],
    targets: [{ type: 'append', path: '.config/amp/AGENTS.md' }],
  },
  {
    id: 'goose',
    name: 'Goose',
    detectDirs: ['.config/goose'],
    bins: ['goose'],
    targets: [{ type: 'append', path: '.config/goose/AGENTS.md' }],
  },
  {
    id: 'openclaw',
    name: 'OpenClaw',
    detectDirs: ['.openclaw'],
    bins: ['openclaw'],
    targets: [
      { type: 'append', path: '.openclaw/OPENCLAW.md' },
      { type: 'rule', path: '.openclaw/rules/github-publish.md' },
    ],
  },
  {
    id: 'zed',
    name: 'Zed',
    detectDirs: ['.config/zed'],
    bins: ['zed'],
    targets: [{ type: 'rule', path: '.config/zed/github-publish.md' }],
  },
  {
    id: 'factory',
    name: 'Factory Droid',
    detectDirs: ['.factory'],
    bins: ['droid'],
    targets: [{ type: 'append', path: '.factory/AGENTS.md' }],
  },
  {
    id: 'trae',
    name: 'Trae',
    detectDirs: ['.trae'],
    bins: ['trae'],
    targets: [{ type: 'rule', path: '.trae/rules/github-publish.md' }],
  },
];

export function getAgent(id) {
  return AGENTS.find((agent) => agent.id === id) || null;
}

// Project-level instruction files written inside a repository (scope: project).
// Agents without a documented project file share AGENTS.md.
const DEFAULT_PROJECT_TARGETS = [{ type: 'append', path: 'AGENTS.md' }];

export const PROJECT_TARGETS = {
  claude: [{ type: 'append', path: 'CLAUDE.md' }],
  gemini: [{ type: 'append', path: 'GEMINI.md' }],
  qwen: [
    { type: 'append', path: 'QWEN.md' },
    { type: 'append', path: 'AGENTS.md' },
  ],
  copilot: [{ type: 'append', path: '.github/copilot-instructions.md' }],
  cursor: [{ type: 'rule', path: '.cursor/rules/github-publish.mdc' }],
  windsurf: [{ type: 'rule', path: '.windsurf/rules/github-publish.md' }],
  cline: [{ type: 'rule', path: '.clinerules/github-publish.md' }],
  roo: [{ type: 'rule', path: '.roo/rules/github-publish.md' }],
  kilocode: [{ type: 'rule', path: '.kilocode/rules/github-publish.md' }],
  kiro: [{ type: 'rule', path: '.kiro/steering/github-publish.md' }],
  continue: [{ type: 'rule', path: '.continue/rules/github-publish.md' }],
  zed: [{ type: 'append', path: '.rules' }],
  trae: [{ type: 'rule', path: '.trae/rules/github-publish.md' }],
};

export function getTargets(agent, scope = 'global') {
  if (scope !== 'project') return agent.targets;
  return PROJECT_TARGETS[agent.id] || DEFAULT_PROJECT_TARGETS;
}

export function validateAgentIds(ids) {
  const unknown = ids.filter((id) => !getAgent(id));
  if (unknown.length) {
    throw new Error(`Unknown agent id: ${unknown.join(', ')}. Run "agent-autopublish list" to see supported ids.`);
  }
  return ids;
}

export function parseAgentList(value) {
  return [...new Set(String(value).split(',').map((part) => part.trim().toLowerCase()).filter(Boolean))];
}
