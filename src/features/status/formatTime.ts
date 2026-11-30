import type { Locale } from '../../shared/contracts.ts';

const formatters = new Map<string, Intl.DateTimeFormat>();
const maxFormatters = 16;

export function formatTime(value: string | null, locale: Locale, timeZone: string, full = false) {
  if (!value) return '—';
  const key = `${locale}\0${timeZone}\0${full}`;
  let formatter = formatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, {
      timeZone,
      ...(full ? { month: '2-digit', day: '2-digit' } : {}),
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
    if (formatters.size >= maxFormatters) formatters.delete(formatters.keys().next().value!);
    formatters.set(key, formatter);
  }
  return formatter.format(new Date(value));
}
