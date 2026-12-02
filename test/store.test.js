import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { store } from '../store.js';

const source = 'owner/repo';
const skillId = 'sample';
const original = '---\nname: sample\ndescription: A test skill\n---\nVersion one.\n';
const replacement = original.replace('one.', 'two.');
const one = '1'.repeat(64);
const two = '2'.repeat(64);

async function setup(t) {
  const temp = await mkdtemp(join(tmpdir(), 'dsh-skills-test-'));
  t.after(() => rm(temp, { recursive: true, force: true }));
  const root = join(temp, 'skills');
  return { root, temp, file: join(root, skillId, 'SKILL.md') };
}

function payload(contents = original, hash = one) {
  return { source, skillId, hash, files: [{ path: 'SKILL.md', contents }] };
}

test('install and list a managed skill through independent storage processes', async t => {
  const { root, file } = await setup(t);
  await store(root, 'install', payload());
  assert.equal(await readFile(file, 'utf8'), original);
  assert.deepEqual(await store(root, 'list'), [{ source, skillId, hash: one, status: 'installed' }]);
  await rm(file);
  assert.equal((await store(root, 'list'))[0].status, 'missing');
});

test('duplicate installation preserves the old contents unless confirmed for that hash', async t => {
  const { root, file } = await setup(t);
  const newer = payload(replacement, two);
  await store(root, 'install', payload());
  await assert.rejects(store(root, 'install', newer), { code: 'confirmation' });
  assert.equal(await readFile(file, 'utf8'), original);
  await assert.rejects(store(root, 'install', { ...newer, confirmed: true, expectedHash: two }), { code: 'conflict' });
  await store(root, 'install', { ...newer, confirmed: true, expectedHash: one });
  assert.equal(await readFile(file, 'utf8'), replacement);
});

test('rejects unmanaged folders and external links without changing their contents', async t => {
  const { root, temp } = await setup(t);
  await mkdir(join(root, 'sample'), { recursive: true });
  const sentinel = join(temp, 'sentinel');
  await writeFile(sentinel, 'keep');
  await symlink(sentinel, join(root, 'sample', 'SKILL.md'));
  await assert.rejects(store(root, 'install', payload()), { code: 'conflict' });
  assert.equal(await readFile(sentinel, 'utf8'), 'keep');
  assert.deepEqual(await store(root, 'list'), []);
});

test('rejects unsafe archive paths and a symlinked skills root', async t => {
  const { root, temp } = await setup(t);
  const target = join(temp, 'outside');
  await mkdir(target);
  const sentinel = join(target, 'sentinel');
  await writeFile(sentinel, 'keep');
  const safe = payload();
  for (const path of ['../outside/sentinel', '/absolute', 'nested/../../sentinel', 'nested\\file']) {
    await assert.rejects(store(root, 'install', {
      ...safe, files: [...safe.files, { path, contents: 'overwrite' }],
    }), { code: 'invalid' });
  }
  const alias = join(temp, 'alias');
  await symlink(target, alias);
  await assert.rejects(store(alias, 'install', safe), { code: 'conflict' });
  assert.equal(await readFile(sentinel, 'utf8'), 'keep');
  assert.deepEqual(await store(root, 'list'), []);
});

test('checks and updates a managed skill only for the two approved hashes', async t => {
  const { root, file } = await setup(t);
  const { runManagedOperation } = await import('../manage.js');
  await store(root, 'install', payload());
  const request = { source, skillId, expectedHash: one };
  const check = { ...request, action: 'check' };
  const update = { ...request, action: 'update', expectedRemoteHash: two };
  const fetchNew = async () => payload(replacement, two);
  assert.deepEqual(await runManagedOperation(root, check, async () => payload()), { status: 'current', hash: one });
  assert.deepEqual(await runManagedOperation(root, check, fetchNew), { status: 'available', hash: two });
  await assert.rejects(runManagedOperation(root, update, fetchNew), { code: 'confirmation' });
  await assert.rejects(runManagedOperation(root, { ...update, confirmed: true }, async () => payload()), { code: 'conflict' });
  assert.equal(await readFile(file, 'utf8'), original);
  await runManagedOperation(root, { ...update, confirmed: true }, fetchNew);
  assert.equal(await readFile(file, 'utf8'), replacement);
  assert.equal((await store(root, 'list'))[0].hash, two);
});

test('preserves a skill on download failure, source loss or invalid staging', async t => {
  const { root, file } = await setup(t);
  const { DirectoryError } = await import('../directory.js');
  const { runManagedOperation } = await import('../manage.js');
  await store(root, 'install', payload());
  const request = { source, skillId, expectedHash: one, expectedRemoteHash: two, confirmed: true };
  for (const [code, status] of [['network', 'unknown'], ['source-unavailable', 'unavailable']]) {
    const fail = async () => { throw new DirectoryError(code, 'Test failure'); };
    assert.equal((await runManagedOperation(root, { ...request, action: 'check' }, fail)).status, status);
    await assert.rejects(runManagedOperation(root, { ...request, action: 'update' }, fail), { code });
  }
  const bad = async () => ({ ...payload(replacement, two), files: [{ path: '../escaped', contents: 'bad' }] });
  await assert.rejects(runManagedOperation(root, { ...request, action: 'update' }, bad), { code: 'invalid' });
  assert.equal(await readFile(file, 'utf8'), original);
  assert.equal((await store(root, 'list'))[0].hash, one);
});

test('uninstall requires confirmation and preserves unmanaged neighbors', async t => {
  const { root, file } = await setup(t);
  const { runManagedOperation } = await import('../manage.js');
  await store(root, 'install', payload());
  const neighbor = join(root, 'unmanaged');
  await mkdir(neighbor);
  const sentinel = join(neighbor, 'SKILL.md');
  await writeFile(sentinel, 'keep');
  const options = { action: 'uninstall', source, skillId, expectedHash: one };
  await assert.rejects(runManagedOperation(root, options), { code: 'confirmation' });
  assert.equal(await readFile(file, 'utf8'), original);
  await assert.rejects(runManagedOperation(root, { ...options, confirmed: true, skillId: 'unmanaged' }),
    { code: 'conflict' });
  assert.equal(await readFile(sentinel, 'utf8'), 'keep');
  assert.deepEqual(await runManagedOperation(root, { ...options, confirmed: true }), { removed: true });
  await assert.rejects(readFile(file), { code: 'ENOENT' });
  assert.equal(await readFile(sentinel, 'utf8'), 'keep');
  assert.deepEqual(await store(root, 'list'), []);
  await assert.rejects(runManagedOperation(root, { ...options, confirmed: true }), { code: 'missing' });
});

test('confirmed uninstall clears a missing managed directory record', async t => {
  const { root } = await setup(t);
  await store(root, 'install', payload());
  await rm(join(root, skillId), { recursive: true });
  assert.equal((await store(root, 'list'))[0].status, 'missing');
  await store(root, 'uninstall', { source, skillId, expectedHash: one, confirmed: true });
  assert.deepEqual(await store(root, 'list'), []);
});
