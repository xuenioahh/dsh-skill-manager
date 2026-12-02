window.__ModuleLoader__.load({
  id: 'dsh-skill-manager',
  factory(require) {
    const { createElement: h, useEffect, useState } = require('react');
    const route = '/api/dsh-skill-manager/search';
    const managedRoute = '/api/dsh-skill-manager/managed';
    const pageSize = 8;
    const statusLabels = {
      current: 'Up to date', available: 'Update available',
      unavailable: 'Source unavailable', unknown: 'Update status unknown',
    };

    async function managedRequest(operation, signal) {
      const options = operation ? {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(operation),
      } : { signal };
      const response = await fetch(managedRoute, options);
      const data = await response.json();
      if (!response.ok) throw new Error(data.message ?? 'The skill operation failed.');
      return data;
    }

    async function request(params, signal) {
      const response = await fetch(route + '?' + new URLSearchParams(params), { signal });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message ?? 'The directory request failed.');
      return data;
    }

    function SkillResult({ skill, installed, busy, onInstall }) {
      const [details, setDetails] = useState(null);
      const [attempt, setAttempt] = useState(0);

      useEffect(() => {
        const controller = new AbortController();
        setDetails(null);
        request({ source: skill.source, skillId: skill.skillId }, controller.signal)
          .then(({ description }) => {
            if (controller.signal.aborted) return;
            const decoder = document.createElement('textarea');
            decoder.innerHTML = description.replaceAll('<', '&lt;');
            setDetails({ text: decoder.value });
          })
          .catch(() => {
            if (!controller.signal.aborted) setDetails({ error: true });
          });
        return () => controller.abort();
      }, [skill.source, skill.skillId, attempt]);

      return h('li', null,
        h('h3', null, skill.name),
        h('p', null, details === null ? 'Loading description…' :
          details.error ? 'Description unavailable.' : details.text),
        details?.error && h('button', { type: 'button', onClick: () => setAttempt(attempt + 1) }, 'Retry description'),
        h('p', null, skill.source + ' · ' + skill.installs.toLocaleString() + ' installs'),
        h('a', { href: skill.url, target: '_blank', rel: 'noopener noreferrer' }, 'Open on Skills.sh'),
        ' ',
        h('button', { type: 'button', disabled: busy || installed?.status === 'conflict',
          onClick: () => onInstall(skill, installed) }, installed ? 'Overwrite' : 'Install'),
      );
    }

    function Discover() {
      const [query, setQuery] = useState('');
      const [submitted, setSubmitted] = useState(null);
      const [result, setResult] = useState(null);
      const [page, setPage] = useState(0);
      const [local, setLocal] = useState([]);
      const [listError, setListError] = useState('');
      const [busy, setBusy] = useState(false);
      const [notice, setNotice] = useState(null);
      const [updates, setUpdates] = useState({});

      async function refresh(signal) {
        try {
          const { skills } = await managedRequest(undefined, signal);
          if (signal?.aborted) return;
          setLocal(skills);
          setListError('');
        } catch (error) {
          if (!signal?.aborted) setListError(error.message);
        }
      }

      useEffect(() => {
        const controller = new AbortController();
        void refresh(controller.signal);
        return () => controller.abort();
      }, []);

      async function install(skill, installed) {
        if (installed && !window.confirm('Overwrite ' + skill.skillId + '?')) return;
        setBusy(true);
        setNotice(null);
        try {
          await managedRequest({
            action: 'install', source: skill.source, skillId: skill.skillId,
            confirmed: Boolean(installed), expectedHash: installed?.hash,
          });
          setUpdates(current => ({ ...current, [skill.skillId]: undefined }));
          setNotice({ text: 'Installed ' + skill.skillId + '. Reload DSH WebUI to refresh its skill menu.' });
          await refresh();
        } catch (error) {
          setNotice({ text: error.message, error: true });
        } finally {
          setBusy(false);
        }
      }

      async function checkOrUpdate(skill, action) {
        const checked = updates[skill.skillId];
        if (action === 'update' && !window.confirm('Update ' + skill.skillId + '?')) return;
        setBusy(true);
        setNotice(null);
        try {
          const result = await managedRequest({
            action, source: skill.source, skillId: skill.skillId, expectedHash: skill.hash,
            confirmed: action === 'update', expectedRemoteHash: checked?.hash,
          });
          if (action === 'check') {
            setUpdates(current => ({ ...current, [skill.skillId]: result }));
          } else {
            setUpdates(current => ({ ...current, [skill.skillId]: { status: 'current' } }));
            setNotice({ text: 'Updated ' + skill.skillId + '.' });
            await refresh();
          }
        } catch (error) {
          setNotice({ text: error.message, error: true });
        } finally {
          setBusy(false);
        }
      }

      async function uninstall(skill) {
        if (!window.confirm('Uninstall ' + skill.skillId + '?')) return;
        setBusy(true);
        setNotice(null);
        try {
          await managedRequest({
            action: 'uninstall', source: skill.source, skillId: skill.skillId,
            confirmed: true, expectedHash: skill.hash,
          });
          setUpdates(current => ({ ...current, [skill.skillId]: undefined }));
          setNotice({ text: 'Uninstalled ' + skill.skillId + '. Reload DSH WebUI to refresh its skill menu.' });
          await refresh();
        } catch (error) {
          setNotice({ text: error.message, error: true });
        } finally {
          setBusy(false);
        }
      }

      useEffect(() => {
        if (submitted === null) return;
        const controller = new AbortController();
        request({ q: submitted.query }, controller.signal)
          .then(({ skills }) => {
            if (!controller.signal.aborted) setResult({ skills });
          })
          .catch(error => {
            if (!controller.signal.aborted) setResult({ error: error.message });
          });
        return () => controller.abort();
      }, [submitted]);

      function search(value) {
        const clean = value.trim();
        if (!clean) return;
        setResult(null);
        setPage(0);
        setSubmitted({ query: clean });
      }

      const skills = result?.skills;
      const lastPage = skills ? Math.ceil(skills.length / pageSize) - 1 : -1;
      const start = page * pageSize;
      return h('section', null,
        h('h2', null, 'Discover Skills'),
        h('form', { onSubmit: event => { event.preventDefault(); search(query); } },
          h('label', null, 'Skill keyword ',
            h('input', {
              type: 'search', required: true, maxLength: 120, value: query,
              onChange: event => setQuery(event.target.value),
            })),
          ' ',
          h('button', { type: 'submit', disabled: !query.trim() }, 'Search'),
        ),
        submitted && !result && h('p', { role: 'status' }, 'Searching Skills.sh…'),
        result?.error && h('div', null,
          h('p', { role: 'alert' }, result.error),
          h('button', { type: 'button', onClick: () => search(submitted.query) }, 'Retry search'),
        ),
        skills?.length === 0 && h('p', { role: 'status' }, 'No skills match this keyword.'),
        skills?.length > 0 && h('div', null,
          h('p', { role: 'status' }, skills.length + ' skills found'),
          h('ul', null, skills.slice(start, start + pageSize).map(skill =>
            h(SkillResult, {
              key: skill.source + '/' + skill.skillId, skill, busy, onInstall: install,
              installed: local.find(row => row.source === skill.source && row.skillId === skill.skillId),
            }))),
          lastPage > 0 && h('nav', { 'aria-label': 'Search results pages' },
            h('button', { type: 'button', disabled: page === 0, onClick: () => setPage(page - 1) }, 'Previous'),
            ' Page ' + (page + 1) + ' of ' + (lastPage + 1) + ' ',
            h('button', { type: 'button', disabled: page === lastPage, onClick: () => setPage(page + 1) }, 'Next'),
          ),
        ),
        busy && h('p', { role: 'status' }, 'Working…'),
        notice && h('p', { role: notice.error ? 'alert' : 'status' }, notice.text),
        h('section', null,
          h('h2', null, 'Installed Skills'),
          listError && h('p', { role: 'alert' }, listError),
          !listError && !local.length && h('p', null, 'No managed skills.'),
          h('ul', null, local.map(skill => h('li', { key: skill.skillId },
            h('strong', null, skill.skillId), ' · ', skill.source, ' · ', skill.status,
            ' · ', h('code', { title: skill.hash }, skill.hash.slice(0, 12)),
            skill.status === 'installed' && h('div', null,
              h('button', { type: 'button', disabled: busy,
                onClick: () => checkOrUpdate(skill, 'check') }, 'Check for Updates'),
              updates[skill.skillId] && h('p', { role: 'status' },
                statusLabels[updates[skill.skillId].status],
                updates[skill.skillId].message ? '. ' + updates[skill.skillId].message : ''),
              updates[skill.skillId]?.status === 'available' && h('button', {
                type: 'button', disabled: busy, onClick: () => checkOrUpdate(skill, 'update'),
              }, 'Update'),
            ),
            h('button', { type: 'button', disabled: busy || skill.status === 'conflict',
              onClick: () => uninstall(skill) }, 'Uninstall'),
          ))),
        ),
      );
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        ctx.slots.inject('settings.section', () => ctx.slots.register(
          { name: 'settings.section', id: 'dsh-skill-manager', label: 'Skill Manager', order: 100 },
          Discover,
        ));
      },
    };
  },
});
