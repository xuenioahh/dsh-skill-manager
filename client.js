window.__ModuleLoader__.load({
  id: 'dsh-skill-manager',
  factory(require) {
    const { createElement: h, useEffect, useState } = require('react');
    const route = '/api/dsh-skill-manager/search';
    const pageSize = 8;

    async function request(params, signal) {
      const response = await fetch(route + '?' + new URLSearchParams(params), { signal });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message ?? 'The directory request failed.');
      return data;
    }

    function SkillResult({ skill }) {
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
      );
    }

    function Discover() {
      const [query, setQuery] = useState('');
      const [submitted, setSubmitted] = useState(null);
      const [result, setResult] = useState(null);
      const [page, setPage] = useState(0);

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
            h(SkillResult, { key: skill.source + '/' + skill.skillId, skill }))),
          lastPage > 0 && h('nav', { 'aria-label': 'Search results pages' },
            h('button', { type: 'button', disabled: page === 0, onClick: () => setPage(page - 1) }, 'Previous'),
            ' Page ' + (page + 1) + ' of ' + (lastPage + 1) + ' ',
            h('button', { type: 'button', disabled: page === lastPage, onClick: () => setPage(page + 1) }, 'Next'),
          ),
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
