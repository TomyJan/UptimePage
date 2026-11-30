import type { Locale, LocalizedText } from '../../shared/contracts.ts';
const timeZones = new Map<string, string>();
export function resolveLocale(languages: readonly string[]): Locale {
  for (const language of languages) {
    const tag = language.toLowerCase();
    if (/^en(?:-|$)/.test(tag)) return 'en';
    if (tag === 'zh' || /^zh-(?:cn|sg|hans)(?:-|$)/.test(tag)) return 'zh-CN';
  }
  return 'en';
}
export function resolveTimeZone(preference: string | null): string {
  const key = preference === null || preference === 'auto' ? 'auto' : preference;
  const cached = timeZones.get(key);
  if (cached) return cached;
  let zone = 'UTC';
  try {
    const selected = key === 'auto' ? Intl.DateTimeFormat().resolvedOptions().timeZone : preference;
    if (selected) {
      new Intl.DateTimeFormat('en', { timeZone: selected }).format();
      zone = selected;
    }
  } catch {
    // Keep UTC when the browser does not recognize the selected timezone.
  }
  timeZones.set(key, zone);
  return zone;
}
export function localize(text: LocalizedText, locale: Locale): string {
  return typeof text === 'string' ? text : (text[locale] ?? text.en);
}
