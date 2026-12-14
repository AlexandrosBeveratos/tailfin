import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import conventionalCommits from 'conventional-changelog-conventionalcommits';
import { CommitParser } from 'conventional-commits-parser';

const { values } = parseArgs({ options: { 'dry-run': { type: 'boolean' } } });
const { homepage } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const parser = new CommitParser((await conventionalCommits()).parser);
const sections = new Map([
  ['breaking', 'Breaking changes'],
  ['feat', 'Features'],
  ['fix', 'Fixes'],
  ['perf', 'Performance'],
  ['revert', 'Reverts'],
]);

function git(...args) {
  return execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
}

// A commit title is plain text even when it contains Markdown, HTML or a mention.
function plain(text) {
  return text
    .replace(/\p{Bidi_Control}/gu, '')
    .replace(/\s+/gu, ' ')
    .trim()
    .replace(/[&<>"@\\`*_[\]~|]/gu, (ch) => '&#' + ch.codePointAt(0) + ';');
}

function history() {
  if (git('rev-parse', '--is-shallow-repository').trim() !== 'false') {
    throw new Error('A full Git history is required. Run git fetch --unshallow first.');
  }

  // NUL separates fields so multiline footers cannot be mistaken for another commit.
  const fields = git(
    'log',
    '--no-show-signature',
    '--no-merges',
    '--min-parents=1',
    '-z',
    '--format=%H%x00%ct%x00%B',
    'HEAD',
  ).split('\0');
  const days = new Map();
  for (let i = 0; i + 2 < fields.length; i += 3) {
    const hash = fields[i];
    const message = fields[i + 2].trim();
    if (!message) continue;
    const { type, scope, subject, notes, revert } = parser.parse(message);
    const group = notes.length ? 'breaking' : revert ? 'revert' : type;
    const title = subject || revert?.header;
    if (!title || !sections.has(group)) continue;

    const date = new Date(Number(fields[i + 1]) * 1000).toISOString().slice(0, 10);
    if (!days.has(date)) days.set(date, new Map());
    const day = days.get(date);
    if (!day.has(group)) day.set(group, []);
    const prefix = scope ? '**' + plain(scope) + '** · ' : '';
    const link = '[`' + hash.slice(0, 7) + '`](' + homepage + '/commit/' + hash + ')';
    day.get(group).push('- ' + prefix + plain(title) + ' (' + link + ')');
  }
  const blocks = [];
  for (const date of [...days.keys()].toSorted((a, b) => b.localeCompare(a))) {
    blocks.push('## ' + date);
    for (const [key, label] of sections) {
      const entries = days.get(date).get(key);
      if (entries) blocks.push('### ' + label, entries.join('\n'));
    }
  }
  return blocks;
}

const file = 'CHANGELOG.md';
const current = readFileSync(file, 'utf8');
const start = '<!-- commits:start -->';
const end = '<!-- commits:end -->';
const markers = current.match(/<!-- commits:(?:start|end) -->/g);
if (markers?.length !== 2 || markers[0] !== start || markers[1] !== end) {
  throw new Error('Expected one pair of commit markers in ' + file);
}
const next =
  current.slice(0, current.indexOf(start)) +
  [start, ...history(), end].join('\n\n') +
  current.slice(current.indexOf(end) + end.length);
if (values['dry-run']) process.stdout.write(next);
else if (current !== next) writeFileSync(file, next);
