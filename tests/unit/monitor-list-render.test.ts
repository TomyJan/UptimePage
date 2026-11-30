import { expect, it } from 'vitest';
import type { MonitorSummary } from '../../src/shared/contracts.ts';
import {
  shouldSkipMonitorListRender,
  type MonitorListProps,
} from '../../src/features/status/MonitorList.tsx';

const base = {
  monitors: [],
  until: '2026-11-30T00:00:00.000Z',
  searching: false,
  loading: false,
  refreshing: false,
  subgroup: 'all',
  failedMonitorIds: [],
};

it('skips list work when all render inputs are unchanged', () => {
  expect(shouldSkipMonitorListRender(base, { ...base })).toBe(true);
});

const changedProps: [string, Partial<MonitorListProps>][] = [
  ['monitors', { monitors: [] as MonitorSummary[] }],
  ['history cutoff', { until: '2026-11-30T00:01:00.000Z' }],
  ['search mode', { searching: true }],
  ['loading state', { loading: true }],
  ['refresh state', { refreshing: true }],
  ['subgroup', { subgroup: 'public' }],
  ['failed monitor set', { failedMonitorIds: ['monitor-1'] }],
];
it.each(changedProps)('rerenders the list when %s changes', (_label, change) => {
  expect(shouldSkipMonitorListRender(base, { ...base, ...change })).toBe(false);
});
