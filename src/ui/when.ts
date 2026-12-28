import { dateLocale as locale } from '@furniture-builder/i18n';

/** Print has its own language. */

export const dateText = (at: string | number) =>
  new Date(at).toLocaleDateString(locale(), { dateStyle: 'medium' });

export const dateTimeText = (at: string | number) =>
  new Date(at).toLocaleString(locale(), { dateStyle: 'medium', timeStyle: 'short' });
