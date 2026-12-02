import { DirectoryError, readDescription, searchSkills } from './directory.js';
import { manageSkills } from './manage.js';

export const inject = ['webServer'];

function sendJson(res, status, value) {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  });
  res.end(JSON.stringify(value));
}

export function apply(ctx) {
  manageSkills(ctx, sendJson);
  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: '/api/dsh-skill-manager/search',
    auth: 'required',
    async handler(req, res, peer) {
      if (peer?.principal.kind !== 'owner') {
        return sendJson(res, 403, { message: 'Owner access is required.' });
      }
      if (req.method !== 'GET') {
        res.setHeader('allow', 'GET');
        return sendJson(res, 405, { message: 'Use GET.' });
      }

      const params = new URL(req.url, 'http://localhost').searchParams;
      const query = params.get('q')?.trim();
      try {
        if (query && query.length <= 120) {
          return sendJson(res, 200, { skills: await searchSkills(query) });
        }
        const source = params.get('source');
        const skillId = params.get('skillId');
        if (source && skillId && !query) {
          return sendJson(res, 200, { description: await readDescription(source, skillId) });
        }
        return sendJson(res, 400, { message: 'Enter a search of 1 to 120 characters.' });
      } catch (error) {
        if (error instanceof DirectoryError) {
          return sendJson(res, error.code === 'timeout' ? 504 : 502, { message: error.message });
        }
        return sendJson(res, 500, { message: 'The skill directory request could not be completed.' });
      }
    },
  }), 'Skill Manager directory route');
}
