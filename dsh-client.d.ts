interface Window {
  __ModuleLoader__: {
    load(module: {
      id: string;
      factory(require: (name: 'react') => typeof import('react')): {
        inject: string[];
        apply(ctx: {
          slots: {
            inject(slot: string, setup: () => unknown): unknown;
            register(slot: { name: string; id: string; label: string; order: number },
              component: import('react').ComponentType): unknown;
          };
        }): void;
      };
    }): void;
  };
}
