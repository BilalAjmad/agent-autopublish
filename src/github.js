import { spawnSync } from 'node:child_process';

function defaultRunner(cmd, args, env) {
  try {
    const result = spawnSync(cmd, args, { encoding: 'utf8', env, timeout: 6000, shell: false });
    return {
      status: typeof result.status === 'number' ? result.status : 1,
      stdout: result.stdout || '',
      stderr: result.stderr || '',
      error: result.error || null,
    };
  } catch (error) {
    return { status: 1, stdout: '', stderr: '', error };
  }
}

export function detectGitHub({ env = process.env, runner = defaultRunner } = {}) {
  const version = runner('gh', ['--version'], env);
  if (version.error || version.status !== 0) {
    return { ghInstalled: false, authenticated: false, account: null, version: null };
  }
  const versionLine = (version.stdout || '').split(/\r?\n/)[0].trim() || null;
  const auth = runner('gh', ['api', 'user', '-q', '.login'], env);
  const account = auth.status === 0 ? (auth.stdout || '').trim() : '';
  return {
    ghInstalled: true,
    authenticated: Boolean(account),
    account: account || null,
    version: versionLine,
  };
}
