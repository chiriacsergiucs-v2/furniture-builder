import { getLang } from '@furniture-builder/i18n';

/** Dates on screen follow the app language, not the browser's (A24 P4-16). Print has its own language. */
const locale = () => (getLang() === 'ru' ? 'ru-RU' : 'en-GB');

export const dateText = (at: string | number) =>
  new Date(at).toLocaleDateString(locale(), { dateStyle: 'medium' });

export const dateTimeText = (at: string | number) =>
  new Date(at).toLocaleString(locale(), { dateStyle: 'medium', timeStyle: 'short' });
