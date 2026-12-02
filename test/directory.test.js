import assert from 'node:assert/strict';
import test from 'node:test';
import { readDescription, searchSkills } from '../directory.js';

const sample = { name: 'Testing', installs: 14, source: 'owner/repo', skillId: 'testing' };
const reply = skills => async () => Response.json({ skills });

test('encodes keyword and maps verified search fields', async () => {
  const result = await searchSkills('browser testing', async (url, options) => {
    assert.equal(url.href, 'https://www.skills.sh/api/search?q=browser+testing');
    assert.equal(options.redirect, 'error');
    return Response.json({ skills: [sample] });
  });
  assert.deepEqual(result, [{ ...sample, url: 'https://www.skills.sh/owner/repo/testing' }]);
});

test('distinguishes empty search, malformed records, and malformed JSON', async () => {
  assert.deepEqual(await searchSkills('empty', reply([])), []);
  await assert.rejects(searchSkills('invalid', reply([{ ...sample, source: '../repo' }])), { code: 'invalid' });
  await assert.rejects(searchSkills('invalid', async () => new Response('not json')), { code: 'invalid' });
});

test('distinguishes timeout from network failure', async () => {
  await assert.rejects(searchSkills('testing', async () => { throw new TypeError('offline'); }), { code: 'network' });
  await assert.rejects(searchSkills('testing', async () => {
    throw new DOMException('expired', 'TimeoutError');
  }), { code: 'timeout' });
});

test('reads description only from a validated detail path', async () => {
  assert.equal(await readDescription('owner/repo', 'testing', async url => {
    assert.equal(url.href, 'https://www.skills.sh/owner/repo/testing');
    return new Response('<meta name="description" content="Test &amp; verify"/>');
  }), 'Test &amp; verify');
  await assert.rejects(readDescription('owner/repo', '../../outside', () => {
    assert.fail('invalid paths must not be fetched');
  }), { code: 'invalid' });
});
