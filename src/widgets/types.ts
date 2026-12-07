import type { PermissionSpec } from '@/composables/usePermissions';
import type { IconName } from '@/libs/icons';
import type { LazyComponent } from '@/libs/lazy';

export interface WidgetDefinition<C extends object = object> {
  type: string;
  name: string;
  description: string;
  icon: IconName;
  defaults: () => C;
  /** Repairs a stored or imported config the defaults couldn't vouch for. */
  sanitise?(config: C): C;
  view: LazyComponent;
  settings?: LazyComponent;
  glance?: LazyComponent;
  /** Method syntax keeps the parameter bivariant, so a definition fits `AnyWidgetDefinition`. */
  permissions?(config: C): PermissionSpec;
  permissionReason?: string;
  /** Access only part of the widget uses, asked for where that part shows so the rest works without it. */
  partialPermissions?(config: C): PermissionSpec;
}

export type AnyWidgetDefinition = WidgetDefinition<object>;

export interface WidgetInstance<C extends object = Record<string, unknown>> {
  id: string;
  type: string;
  title?: string;
  glance: boolean;
  config: C;
}

export const defineWidget = <C extends object>(definition: WidgetDefinition<C>) => definition;

// Item checks for `sanitise` hooks.
export const isString = (value: unknown): value is string => typeof value === 'string';

export const hasStrings =
  <T>(...keys: (keyof T & string)[]) =>
  (value: unknown): value is T =>
    typeof value === 'object' && value !== null && keys.every((key) => typeof (value as Record<string, unknown>)[key] === 'string');
