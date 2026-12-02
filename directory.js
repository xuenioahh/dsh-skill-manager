const origin = 'https://www.skills.sh';
const sourcePattern = /^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/;
const segmentPattern = /^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/;

export class DirectoryError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

function responseError(error) {
  if (error?.name === 'TimeoutError') {
    return new DirectoryError('timeout', 'Skills.sh took too long to respond.');
  }
  return new DirectoryError('network', 'Could not reach Skills.sh.');
}

async function fetchPage(fetcher, path, parse) {
  try {
    const response = await fetcher(new URL(path, origin), {
      redirect: 'error',
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw new Error('Request failed');
    return await parse(response);
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new DirectoryError('invalid', 'Skills.sh returned invalid data.');
    }
    throw responseError(error);
  }
}

export async function searchSkills(query, fetcher = fetch) {
  const results = await fetchPage(fetcher, '/api/search?' + new URLSearchParams({ q: query }), res => res.json());
  if (!Array.isArray(results?.skills)) {
    throw new DirectoryError('invalid', 'Skills.sh returned invalid search results.');
  }

  const entries = results.skills.filter(skill => (
    typeof skill?.name === 'string' && skill.name.trim() &&
    typeof skill.source === 'string' && sourcePattern.test(skill.source) &&
    skill.source.split('/').every(segment => segmentPattern.test(segment)) &&
    typeof skill.skillId === 'string' && segmentPattern.test(skill.skillId) &&
    Number.isSafeInteger(skill.installs) && skill.installs >= 0
  ));

  if (entries.length === 0 && results.skills.length > 0) {
    throw new DirectoryError('invalid', 'Skills.sh returned results with missing fields.');
  }

  return entries.map(({ name, source, skillId, installs }) => ({
    name, source, skillId, installs, url: origin + '/' + source + '/' + skillId,
  }));
}

export async function readDescription(source, skillId, fetcher = fetch) {
  if (!sourcePattern.test(source) || !source.split('/').every(part => segmentPattern.test(part)) ||
      !segmentPattern.test(skillId)) {
    throw new DirectoryError('invalid', 'Invalid skill reference.');
  }
  const page = await fetchPage(fetcher, '/' + source + '/' + skillId, res => res.text());
  const description = page.match(/<meta\s+name=["']description["']\s+content="([^"]*)"/i)?.[1];
  if (!description) throw new DirectoryError('invalid', 'Skills.sh did not return a description.');
  return description;
}
