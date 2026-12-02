import assert from 'node:assert/strict';
import test from 'node:test';
import { downloadSnapshot } from '../snapshot.js';

const manifest = { path: 'SKILL.md', contents: '---\nname: sample\ndescription: Test skill\n---\nTest.\n' };
const note = { path: 'notes.txt', contents: 'Details' };
const download = (files, hash = 'upstream') => downloadSnapshot('owner/repo', 'sample', async url => {
  assert.equal(url.href, 'https://www.skills.sh/api/download/owner/repo/sample');
  return Response.json({ files, hash });
});

test('normalizes file order and compares the actual snapshot content', async () => {
  const a = await download([manifest, note]);
  const b = await download([note, manifest], 'upstream changed');
  const c = await download([manifest, { ...note, contents: 'Revised' }]);
  assert.equal(a.hash, b.hash);
  assert.notEqual(a.hash, c.hash);
});

test('rejects missing frontmatter, escaping paths and entries that declare links', async () => {
  for (const files of [[note], [manifest, { ...note, path: '../out' }], [{ ...manifest, type: 'symlink' }]]) {
    await assert.rejects(download(files), { code: 'invalid' });
  }
});

test('reports network timeout and unavailable sources distinctly', async () => {
  await assert.rejects(downloadSnapshot('owner/repo', 'sample', async () => new Response(null, { status: 404 })),
    { code: 'source-unavailable' });
  await assert.rejects(downloadSnapshot('owner/repo', 'sample', async () => { throw new TypeError('offline'); }),
    { code: 'network' });
  await assert.rejects(downloadSnapshot('owner/repo', 'sample', async () => {
    throw new DOMException('expired', 'TimeoutError');
  }), { code: 'timeout' });
});
