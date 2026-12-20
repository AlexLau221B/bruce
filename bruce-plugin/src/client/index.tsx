import type { ClientContext } from './dsh';
import { dictionaries } from './i18n';
import { BrucePage } from './ui/BrucePage';
import { BruceSidebarIcon } from './ui/Icon';

const NAMESPACE = 'bruce';

/** Client services this plugin needs from the DSH web page. */
export const inject = ['slots', 'locale'] as const;

export function apply(ctx: ClientContext): void {
  ctx.effect(() => ctx.locale.register(NAMESPACE, dictionaries), 'bruce: dictionaries');

  ctx.slots.inject('main', () => {
    ctx.slots.register({ name: 'main', key: 'bruce', locale: NAMESPACE }, BrucePage);
  });

  ctx.slots.inject('sidebar.panellist', () => {
    ctx.slots.register(
      { name: 'sidebar.panellist', id: 'bruce', order: 20, label: 'Bruce' },
      BruceSidebarIcon,
    );
  });
}
