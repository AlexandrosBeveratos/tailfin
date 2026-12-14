import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, it, onTestFinished } from 'vitest';

const script = join(import.meta.dirname, '../scripts/changelog.mjs');
const baseline =
  '# Changes\n\n<!-- commits:start -->\n\n<!-- commits:end -->\n\n## Handwritten notes\n';

function repository(initial = 'chore: initial commit') {
  const root = mkdtempSync(join(tmpdir(), 'tailfin-changelog-'));
  onTestFinished(() => rmSync(root, { recursive: true, force: true }));
  const cwd = join(root, 'main');
  const env = {
    PATH: process.env.PATH,
    HOME: root,
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_AUTHOR_NAME: 'Pilot',
    GIT_AUTHOR_EMAIL: 'pilot@example.com',
    GIT_COMMITTER_NAME: 'Pilot',
    GIT_COMMITTER_EMAIL: 'pilot@example.com',
    GIT_COMMITTER_DATE: '2026-06-10T15:30:00Z',
  };
  const options = { cwd, env, encoding: 'utf8', stdio: 'pipe' };
  execFileSync('git', ['init', '-q', '-b', 'main', cwd], { env });
  const git = (...args) => execFileSync('git', args, options).trim();
  const commit = (title, date = '2026-06-10T15:30:00Z') => {
    env.GIT_COMMITTER_DATE = date;
    git('commit', '-q', '--allow-empty', '-m', title);
    return git('rev-parse', 'HEAD');
  };
  const write = (text) => writeFileSync(join(cwd, 'CHANGELOG.md'), text);
  const read = () => readFileSync(join(cwd, 'CHANGELOG.md'), 'utf8');
  const run = (...args) => execFileSync(process.execPath, [script, ...args], options);
  write(baseline);
  git('add', 'CHANGELOG.md');
  commit(initial);
  return { root, cwd, read, write, commit, run, git, options };
}

it('leaves the initial build to the handwritten notes and records the next feature', () => {
  const { commit, read, run } = repository('feat: introduce the simulator');
  run();
  expect(read()).toBe(baseline);
  commit('feat: add a new destination');
  run();
  expect(read()).toContain('### Features\n\n- add a new destination');
  expect(read()).not.toContain('introduce the simulator');
});

it('groups by UTC commit date and links each user-facing change once', () => {
  const { commit, read, run } = repository();
  const hash = commit('feat(camera): add wing view');
  commit('docs: explain controls');
  commit('refactor!: change input mapping');
  commit('fix(audio): restore cabin sound');
  commit('chore: remove format\n\nBREAKING CHANGE: import older files first');
  commit('perf: cache map tiles', '2026-06-10T19:30:00-07:00');
  const preview = run('--dry-run');
  expect(read()).toBe(baseline);
  expect(preview).toContain('## 2026-06-11\n\n### Performance\n\n- cache map tiles');
  expect(preview).toContain('## 2026-06-10\n\n### Breaking changes');
  expect(preview).toContain('change input mapping');
  expect(preview).toContain('remove format');
  expect(preview).toContain('### Features\n\n- **camera** · add wing view');
  expect(preview).toContain('github.com/felixpy/tailfin/commit/' + hash);
  expect(preview).toContain('### Fixes\n\n- **audio** · restore cabin sound');
  expect(preview).not.toMatch(/explain controls|initial commit|import older/);
  expect(preview.match(/\/commit\//g)).toHaveLength(5);
  run();
  expect(read()).toBe(preview);
  commit('chore: update changelog');
  run();
  expect(read()).toBe(preview);
  expect(read()).toMatch(/<!-- commits:end -->\n\n## Handwritten notes\n$/);
});

it('skips merges and maintenance while retaining the original change and its revert', () => {
  const { git, commit, run, read } = repository();
  commit('test: improve coverage');
  run();
  expect(read()).toBe(baseline);
  git('switch', '-qc', 'wing');
  const hash = commit('feat: add camera');
  git('switch', '-q', 'main');
  git('merge', '--no-ff', '-qm', 'feat: merge camera branch', 'wing');
  commit('Revert "feat: add camera"\n\nThis reverts commit ' + hash + '.');
  run();
  expect(read()).not.toContain('merge camera branch');
  expect(read()).toContain('### Reverts\n\n- feat: add camera');
  expect(read().match(/\/commit\//g)).toHaveLength(2);
});

it('treats commit titles as untrusted text and keeps consecutive runs stable', () => {
  const { commit, run, read } = repository();
  commit('fix(a*b): 修复 ![foo](file) <img src="bad"> @anyone <!-- commits:end -->');
  run();
  const result = read();
  expect(result).toContain('修复');
  expect(result).not.toMatch(/!\[foo\]|<img|@anyone|a\*b/);
  run();
  expect(read()).toBe(result);
});

it('refuses to overwrite handwritten notes if generation markers are damaged', () => {
  const { write, run, read } = repository();
  write(baseline + '<!-- commits:end -->');
  expect(() => run()).toThrow(/one pair of commit markers/);
  expect(read()).toBe(baseline + '<!-- commits:end -->');
});

it('rejects a partial history before replacing previous entries', () => {
  const { git, commit, cwd, root, options } = repository();
  commit('feat: new view');
  const shallow = join(root, 'shallow');
  git('clone', '-q', '--depth=1', pathToFileURL(cwd).href, shallow);
  expect(() => execFileSync(process.execPath, [script], { ...options, cwd: shallow })).toThrow(
    /full Git history/,
  );
  expect(readFileSync(join(shallow, 'CHANGELOG.md'), 'utf8')).toBe(baseline);
});
