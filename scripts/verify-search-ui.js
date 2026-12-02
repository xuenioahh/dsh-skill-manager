async page => {
  const input = page.getByRole('searchbox', { name: 'Skill keyword' });
  const button = page.getByRole('button', { name: 'Search', exact: true });
  const routePattern = '**/api/dsh-skill-manager/search?*';
  let releaseSlow;
  let releaseEmpty;
  let startedSlow;
  const slowStarted = new Promise(resolve => { startedSlow = resolve; });
  const slowGate = new Promise(resolve => { releaseSlow = resolve; });
  const emptyGate = new Promise(resolve => { releaseEmpty = resolve; });
  let retries = 0;
  const fixture = name => ({
    name, source: 'owner/repo', skillId: name.toLowerCase(), installs: 10,
    url: 'https://www.skills.sh/owner/repo/' + name.toLowerCase(),
  });

  await page.route(routePattern, async route => {
    const query = new URL(route.request().url()).searchParams.get('q');
    if (query === 'Slow') {
      startedSlow();
      await slowGate;
      await route.fulfill({ json: { skills: [fixture('Slow')] } }).catch(() => {});
      return;
    }
    if (query === 'Empty') {
      await emptyGate;
      return route.fulfill({ json: { skills: [] } });
    }
    if (query === 'Retry' && retries++ === 0) {
      return route.fulfill({ status: 502, json: { message: 'Could not reach Skills.sh.' } });
    }
    return route.fulfill({ json: query ? { skills: [fixture(query)] } : { description: 'Controlled detail' } });
  });

  async function search(query) {
    await input.fill(query);
    await button.click();
  }
  try {
    await search('Empty');
    await page.getByText('Searching Skills.sh…').waitFor();
    releaseEmpty();
    await page.getByText('No skills match this keyword.').waitFor();

    await search('Retry');
    await page.getByRole('alert').getByText('Could not reach Skills.sh.').waitFor();
    await page.getByRole('button', { name: 'Retry search' }).click();
    await page.getByRole('heading', { name: 'Retry', exact: true }).waitFor();

    await search('Slow');
    await slowStarted;
    const slowAborted = page.waitForEvent('requestfailed', {
      predicate: request => new URL(request.url()).searchParams.get('q') === 'Slow',
      timeout: 5000,
    });
    await search('Quick');
    await page.getByRole('heading', { name: 'Quick', exact: true }).waitFor();
    await slowAborted;
    releaseSlow();
    await page.getByRole('heading', { name: 'Quick', exact: true }).waitFor();
    if (await page.getByRole('heading', { name: 'Slow', exact: true }).count()) {
      throw new Error('An older request replaced the current results.');
    }
    return 'Passed: loading, empty results, failure, retry, stale request cancellation.';
  } finally {
    releaseSlow();
    releaseEmpty();
    await page.unroute(routePattern);
  }
}
