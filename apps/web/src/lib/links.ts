import { localePath, type Locale } from './locale';

/** Public page of a food (`/foods/…`) or a dish (`/recipes/…`). */
export const itemHref = (locale: Locale, item: { kind: string; slug: string }) =>
  localePath(locale, item.kind === 'recipe' ? `/recipes/${item.slug}` : `/foods/${item.slug}`);
