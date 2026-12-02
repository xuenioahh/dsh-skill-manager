import { createHash } from 'node:crypto';
import { parse } from 'yaml';
import { DirectoryError } from './directory.js';

const segment = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/;
const component = /^[A-Za-z0-9_.@+ -]{1,180}$/;
const maxBytes = 16 * 1024 * 1024;

function invalid(message) {
  return new DirectoryError('invalid', message);
}

export function isSkillReference(source, skillId) {
  return typeof source === 'string' && source.split('/').length === 2 &&
    source.split('/').every(part => segment.test(part)) &&
    typeof skillId === 'string' && segment.test(skillId);
}

export async function downloadSnapshot(source, skillId, fetcher = fetch) {
  if (!isSkillReference(source, skillId)) throw invalid('Invalid skill reference.');
  const signal = AbortSignal.timeout(10000);
  let snapshot;
  try {
    const response = await fetcher(
      new URL('/api/download/' + source + '/' + skillId, 'https://www.skills.sh'),
      { redirect: 'error', signal },
    );
    if (response.status === 404 || response.status === 410) {
      await response.body?.cancel();
      throw new DirectoryError('source-unavailable', 'This skill is unavailable from Skills.sh.');
    }
    if (!response.ok || !response.body) {
      await response.body?.cancel();
      throw new DirectoryError('network', 'Could not download this skill from Skills.sh.');
    }
    const chunks = [];
    let size = 0;
    for await (const chunk of response.body) {
      size += chunk.length;
      if (size > maxBytes) throw invalid('Skill snapshot exceeds the download limit.');
      chunks.push(chunk);
    }
    snapshot = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch (error) {
    if (error instanceof DirectoryError) throw error;
    if (error instanceof SyntaxError) throw invalid('Skills.sh returned an invalid snapshot.');
    if (signal.aborted || error?.name === 'TimeoutError') {
      throw new DirectoryError('timeout', 'The skill download timed out.');
    }
    throw new DirectoryError('network', 'Could not download this skill from Skills.sh.');
  }

  if (!Array.isArray(snapshot?.files) || !snapshot.files.length || snapshot.files.length > 512) {
    throw invalid('The skill snapshot contains an invalid file list.');
  }
  const paths = new Set();
  const files = snapshot.files.map(entry => {
    if (typeof entry?.path !== 'string' || typeof entry.contents !== 'string' ||
        Object.keys(entry).some(key => key !== 'path' && key !== 'contents')) {
      throw invalid('Only regular snapshot files are supported.');
    }
    const parts = entry.path.split('/');
    if (parts.length > 24 || parts[0] === '.dsh-skill-owner.json' ||
        parts.some(part => !component.test(part) || part === '.' || part === '..') ||
        paths.has(entry.path) || Buffer.byteLength(entry.contents) > maxBytes / 2) {
      throw invalid('The skill snapshot contains an unsafe file path or size.');
    }
    paths.add(entry.path);
    return { path: entry.path, contents: entry.contents };
  }).sort((left, right) => left.path < right.path ? -1 : Number(left.path > right.path));

  const manifest = files.find(file => file.path === 'SKILL.md');
  const front = manifest?.contents.replaceAll('\r\n', '\n').match(/^---\n(.+?)\n---(?:\n|$)/s);
  let data;
  try {
    data = front && parse(front[1], { maxAliasCount: 0 });
  } catch {
    throw invalid('SKILL.md contains invalid YAML.');
  }
  if (typeof data?.name !== 'string' || !data.name.trim() ||
      typeof data.description !== 'string' || !data.description.trim()) {
    throw invalid('SKILL.md requires a name and description.');
  }

  const hash = createHash('sha256').update(JSON.stringify(files)).digest('hex');
  return { source, skillId, hash, files };
}
