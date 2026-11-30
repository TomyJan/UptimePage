import { expect, it, vi } from 'vitest';
import { formatTime } from '../../src/features/status/formatTime.ts';

it('reuses the same Intl formatter for repeated time labels', () => {
  const formatter = vi.spyOn(Intl, 'DateTimeFormat');
  try {
    expect(formatTime('2026-11-30T12:00:00.000Z', 'en', 'UTC')).toBe('12:00:00');
    expect(formatTime('2026-11-30T12:01:00.000Z', 'en', 'UTC')).toBe('12:01:00');
    expect(formatter).toHaveBeenCalledTimes(1);
  } finally {
    formatter.mockRestore();
  }
});
