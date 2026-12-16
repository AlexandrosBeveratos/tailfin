import { readFile } from 'node:fs/promises';
import { expect, it } from 'vitest';
import { gallery } from '../scripts/contributors.mjs';

function person(id, contributions = 1) {
  return { id, login: `pilot-${id}`, contributions, type: 'User' };
}

function avatar(url) {
  return new Response(url, { headers: { 'content-type': 'image/png' } });
}

it('includes contributors across pages, skipping bots and duplicate users', async () => {
  const first = person(1);
  const second = person(2, 3);
  const result = await gallery(
    [
      [first, { ...person(3), type: 'Bot' }],
      [first, second],
    ],
    avatar,
  );
  expect(result.count).toBe(2);
  expect(result.svg).toContain('width="143" height="74"');
  expect(result.svg).toContain('translate(5 5)"><title>@pilot-2');
  expect(result.svg).toContain('translate(74 5)"><title>@pilot-1');
  expect(result.svg.match(/href="data:image\/png;base64,/g)).toHaveLength(2);
  expect(result.svg).not.toContain('avatars.githubusercontent.com');
  expect(result.svg).not.toContain('pilot-3');
  expect(result.svg).not.toContain('<a ');
  expect(result.svg.match(/clip-path="url\(#circle\)"/g)).toHaveLength(2);
});

it('keeps publication stable when counts change without changing rank', async () => {
  const before = await gallery([[person(2), person(1)]], avatar);
  const after = await gallery([[person(1, 2), person(2)]], avatar);
  expect(after).toEqual(before);
});

it('wraps a full row without dropping the last contributor', async () => {
  const users = Array.from({ length: 12 }, (_, i) => person(i + 1));
  const { svg } = await gallery([users], avatar);
  expect(svg).toContain('height="143"');
  expect(svg).toContain('translate(5 74)"><title>@pilot-12');
});

it('fails before publishing an empty, unsafe or incomplete gallery', async () => {
  await expect(gallery([[]], avatar)).rejects.toThrow('No contributors');
  await expect(gallery([[{ ...person(1), login: 'bad"><tag' }]], avatar)).rejects.toThrow(
    'Invalid login',
  );
  const users = [[person(1)]];
  await expect(gallery(users, () => new Response(null, { status: 503 }))).rejects.toThrow('503');
  await expect(gallery(users, () => new Response('<svg/>'))).rejects.toThrow('Invalid avatar type');
});

it('reflects renames, replacements and new portraits in the shared image', async () => {
  const original = await gallery([[person(1), person(2)]], avatar);
  const refreshed = await gallery([[person(1), person(2)]], () => avatar('new picture'));
  expect(refreshed.svg).not.toBe(original.svg);

  const next = await gallery([[{ ...person(1), login: 'renamed' }, person(3)]], avatar);
  expect(next.svg).toContain('@renamed');
  expect(next.svg).toContain('@pilot-3');
  expect(next.svg).not.toContain('@pilot-1');
  expect(next.svg).not.toContain('@pilot-2');
});

it.each(['README.md', 'README.zh-CN.md'])(
  '%s links the shared image to the contribution graph without listing individual avatars',
  async (file) => {
    const markdown = await readFile(file, 'utf8');
    const base = 'https://raw.githubusercontent.com/felixpy/tailfin/refs/heads/codex/contributors';
    expect(markdown).toContain(
      `](${base}/contributors.svg)](https://github.com/felixpy/tailfin/graphs/contributors)`,
    );
    expect(markdown).not.toContain(`${base}/avatars/`);
  },
);
