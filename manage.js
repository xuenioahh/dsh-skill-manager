import { homedir } from 'node:os';
import { resolve } from 'node:path';
import { DirectoryError } from './directory.js';
import { downloadSnapshot, isSkillReference } from './snapshot.js';
import { store } from './store.js';

const route = '/api/dsh-skill-manager/managed';

export async function runManagedOperation(root, operation, download = downloadSnapshot) {
  const { action, source, skillId, confirmed, expectedHash, expectedRemoteHash } = operation ?? {};
  if (!['install', 'check', 'update', 'uninstall'].includes(action) || !isSkillReference(source, skillId)) {
    throw new DirectoryError('bad-request', 'Invalid skill operation.');
  }
  if (action === 'install') {
    const snapshot = await download(source, skillId);
    return { skill: await store(root, 'install', { ...snapshot, confirmed, expectedHash }) };
  }

  if (action === 'uninstall') {
    return store(root, 'uninstall', { source, skillId, confirmed, expectedHash });
  }

  const rows = await store(root, 'list');
  const installed = rows.find(row => row.source === source && row.skillId === skillId);
  if (installed?.status !== 'installed' || installed.hash !== expectedHash) {
    throw Object.assign(new Error('The installed skill changed. Reload the list and try again.'), { code: 'conflict' });
  }
  if (action === 'update' && confirmed !== true) {
    throw Object.assign(new Error('Explicit confirmation is required.'), { code: 'confirmation' });
  }

  let snapshot;
  try {
    snapshot = await download(source, skillId);
  } catch (error) {
    if (action !== 'check' || !(error instanceof DirectoryError)) throw error;
    return {
      status: error.code === 'source-unavailable' ? 'unavailable' : 'unknown',
      message: error.message,
    };
  }
  if (action === 'check') {
    return { status: snapshot.hash === installed.hash ? 'current' : 'available', hash: snapshot.hash };
  }
  if (snapshot.hash !== expectedRemoteHash) {
    throw Object.assign(new Error('The remote skill changed. Check again before updating.'), { code: 'conflict' });
  }
  return { skill: await store(root, 'update', { ...snapshot, confirmed, expectedHash }) };
}

export function manageSkills(ctx, sendJson) {
  const root = resolve(process.env.DSH_HOME?.trim() || resolve(homedir(), '.dsh'), 'skills');
  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: route,
    auth: 'required',
    async handler(req, res, peer) {
      if (peer?.principal.kind !== 'owner') {
        return sendJson(res, 403, { message: 'Owner access is required.' });
      }
      try {
        if (req.method === 'GET') {
          return sendJson(res, 200, { skills: await store(root, 'list') });
        }
        if (req.method !== 'POST' || req.headers['content-type'] !== 'application/json') {
          return sendJson(res, 400, { message: 'Send a JSON skill operation.' });
        }
        const fetchSite = req.headers['sec-fetch-site'];
        if (fetchSite && fetchSite !== 'same-origin') {
          return sendJson(res, 403, { message: 'Submit skill operations from DSH Settings.' });
        }
        let body = '';
        for await (const chunk of req) {
          body += chunk;
          if (body.length > 8192) return sendJson(res, 413, { message: 'The request is too large.' });
        }

        const result = await runManagedOperation(root, JSON.parse(body));
        return sendJson(res, 200, result);
      } catch (error) {
        if (error instanceof DirectoryError) {
          const status = { timeout: 504, 'source-unavailable': 404, invalid: 422, 'bad-request': 400 }[error.code] ?? 502;
          return sendJson(res, status, { message: error.message, code: error.code });
        }
        if (error instanceof SyntaxError) {
          return sendJson(res, 400, { message: 'Invalid JSON skill operation.' });
        }
        if (['confirmation', 'conflict', 'missing', 'invalid'].includes(error?.code)) {
          return sendJson(res, 409, { message: error.message, code: error.code });
        }
        return sendJson(res, 500, { message: 'The local skill operation failed.' });
      }
    },
  }), 'Skill Manager local operations');
}
