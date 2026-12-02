window.__ModuleLoader__.load({
  id: 'dsh-skill-manager',
  factory(require) {
    const { createElement } = require('react');
    return {
      inject: ['slots'],
      apply(ctx) {
        ctx.slots.inject('settings.section', () => ctx.slots.register(
          { name: 'settings.section', id: 'dsh-skill-manager', label: 'Skill Manager', order: 100 },
          () => createElement('h2', null, 'Skill Manager — Hello World'),
        ));
      },
    };
  },
});
