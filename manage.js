import { homedir } from 'node:os';
import { resolve } from 'node:path';
import { DirectoryError } from './directory.js';
import { downloadSnapshot, isSkillReference } from './snapshot.js';
import { store } from './store.js';

const route = '/api/dsh-skill-manager/managed';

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
        let body = '';
        for await (const chunk of req) {
          body += chunk;
          if (body.length > 8192) return sendJson(res, 413, { message: 'The request is too large.' });
        }

        const { action, source, skillId, confirmed, expectedHash } = JSON.parse(body) ?? {};
        if (action !== 'install' || !isSkillReference(source, skillId)) {
          return sendJson(res, 400, { message: 'Invalid skill operation.' });
        }

        const snapshot = await downloadSnapshot(source, skillId);
        const skill = await store(root, 'install', { ...snapshot, confirmed, expectedHash });
        return sendJson(res, 200, { skill });
      } catch (error) {
        if (error instanceof DirectoryError) {
          const status = { timeout: 504, 'source-unavailable': 404, invalid: 422 }[error.code] ?? 502;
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
