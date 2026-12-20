import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

interface CapturedModule {
  id: string;
  factory: (nodeRequire: NodeRequire) => unknown;
}

test('the built client is a loadable DSH module that registers both slots', () => {
  const clientPath = fileURLToPath(new URL('../client.js', import.meta.url));
  const packageJson = JSON.parse(
    readFileSync(fileURLToPath(new URL('../package.json', import.meta.url)), 'utf8'),
  ) as { name: string };
  let captured: CapturedModule | undefined;
  (globalThis as any).window = {
    __ModuleLoader__: {
      load(definition: CapturedModule) {
        captured = definition;
      },
    },
  };
  vm.runInThisContext(readFileSync(clientPath, 'utf8'), { filename: 'client.js' });
  assert.ok(captured);
  assert.equal(captured.id, packageJson.name);

  const plugin = captured.factory(createRequire(import.meta.url)) as {
    inject: readonly string[];
    apply(ctx: unknown): void;
  };
  assert.deepEqual([...plugin.inject], ['slots', 'locale']);
  assert.equal(typeof plugin.apply, 'function');

  const registrations: { owner: string | null; options: any; component: unknown }[] = [];
  let localeRegister: any = null;
  let owner: string | null = null;
  plugin.apply({
    effect(effect: () => void) {
      return effect();
    },
    locale: {
      register(namespace: string, dictionaries: Record<string, Record<string, string>>) {
        localeRegister = { namespace, dictionaries };
        return () => {};
      },
    },
    slots: {
      inject(key: string, callback: () => void) {
        owner = key;
        callback();
        owner = null;
        return () => {};
      },
      register(options: any, component: unknown) {
        registrations.push({ owner, options, component });
        return () => {};
      },
    },
  });

  assert.ok(localeRegister);
  assert.equal(localeRegister.namespace, 'bruce');
  assert.deepEqual(
    Object.keys(localeRegister.dictionaries.zh).sort(),
    Object.keys(localeRegister.dictionaries.en).sort(),
  );
  assert.equal(registrations.length, 2);
  const main = registrations.find((item) => item.owner === 'main');
  const sidebar = registrations.find((item) => item.owner === 'sidebar.panellist');
  assert.equal(main?.options.key, 'bruce');
  assert.equal(main?.options.locale, 'bruce');
  assert.equal(sidebar?.options.id, 'bruce');
  assert.equal(sidebar?.options.label, 'Bruce');
});
