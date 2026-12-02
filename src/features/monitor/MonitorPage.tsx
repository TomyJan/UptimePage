import { rangeMilliseconds } from '../../shared/ranges.ts';
import { useSnapshotRefresh } from '../refresh/useSnapshotRefresh.ts';
import { LoadNotice } from '../refresh/LoadNotice.tsx';
import { errorMessage } from '../refresh/feedback.ts';
import { TransitionLink } from '../../components/TransitionLink.tsx';
import { useEffect, useState } from 'react';
import { useLocation, useParams } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import { DataTooltip } from '../../components/DataTooltip.tsx';
import type { MonitorDetail, Range } from '../../shared/contracts.ts';
import { usePublicConfig } from '../../data/config.ts';
import { useMonitorQuery } from '../../data/hooks.ts';

import { ApiClientError } from '../../data/client.ts';
import { Logo } from '../../components/Logo.tsx';
import { MonitorLink } from '../../components/MonitorLink.tsx';
import { StatusBadge } from '../../components/StatusBadge.tsx';
import { localize } from '../preferences/locale.ts';
import { usePreferences } from '../preferences/store.ts';
import { useCopy } from '../preferences/copy.ts';
import { RefreshControl } from '../refresh/RefreshControl.tsx';
import { HistoryBars, useFormatTime } from '../status/HistoryBars.tsx';
import { ResponseChart } from './ResponseChart.tsx';
import { MonitorLayout, MonitorToolbar } from './MonitorLayout.tsx';
import { ChartLoading, HistoryLoading } from '../../components/Loading.tsx';
import { AnimatedHeight } from '../../components/AnimatedHeight.tsx';
import discoveryConfig from '../../../.generated/discovery-config.ts';
import { setPageMetadata } from '../../app/metadata.ts';
export function MonitorPage() {
  const { groupId = '', monitorId = '' } = useParams();
  return <MonitorContent key={`${groupId}:${monitorId}`} groupId={groupId} monitorId={monitorId} />;
}
function MonitorContent({ groupId, monitorId }: { groupId: string; monitorId: string }) {
  const publicConfig = usePublicConfig();
  const time = useFormatTime();
  const [range, setRange] = useState<Range>('24h'),
    q = useMonitorQuery(groupId, monitorId, range),
    t = useCopy(),
    { locale } = usePreferences(),
    location = useLocation();
  const [known, setKnown] = useState<MonitorDetail | null>(null);
  useEffect(() => {
    if (q.data && !q.isPlaceholderData) setKnown(q.data);
  }, [q.data, q.isPlaceholderData]);
  const group = publicConfig.groups.find((g) => g.id === groupId);
  const requestedSubgroup = new URLSearchParams(location.search).get('s');
  const fallback = new URLSearchParams({ g: groupId });
  if (requestedSubgroup && group?.subgroups.some((s) => s.id === requestedSubgroup))
    fallback.set('s', requestedSubgroup);
  const returnTo =
    typeof location.state?.returnTo === 'string' && location.state.returnTo.startsWith('/?')
      ? location.state.returnTo
      : `/?${fallback}`;
  const contextSubgroup = requestedSubgroup ?? new URLSearchParams(returnTo.split('?')[1]).get('s');
  const subgroup = group?.subgroups.some((s) => s.id === contextSubgroup)
    ? contextSubgroup!
    : 'all';
  const back = (
    <TransitionLink className="back" to={returnTo}>
      <ArrowLeft size={14} />
      {t('back')}
    </TransitionLink>
  );
  const denied = q.error instanceof ApiClientError && q.error.code === 'not-found';
  const data = q.data ?? known;

  const refresh = useSnapshotRefresh(q, `${groupId}:${monitorId}:${range}`, data ?? undefined);
  const refreshControl = <RefreshControl {...refresh} />;
  const routeDenied = !publicConfig.groups.some((g) => g.id === groupId) || denied;
  const failed = !data && q.isError;
  const d = data,
    windowFrom = data
      ? new Date(Date.parse(data.fetchedAt) - rangeMilliseconds(data.range)).toISOString()
      : '',
    name = d ? localize(d.monitor.name, locale) : '';
  const rangeError = q.isError && (!q.data || data?.range !== range);
  const rangeLoading = !rangeError && (q.isPlaceholderData || data?.range !== range);
  const notFound = t('notFound');
  useEffect(() => {
    const siteName = localize(publicConfig.site.name, locale);
    if (!group || routeDenied || failed) {
      setPageMetadata({
        title: `${notFound} | ${siteName}`,
        description: notFound,
        siteUrl: discoveryConfig.siteUrl,
        canonicalPath: null,
        indexable: false,
      });
      return;
    }
    if (!d) return;
    const description = d.monitor.description
      ? localize(d.monitor.description, locale)
      : locale === 'zh-CN'
        ? `${name} 的公开状态与历史监控信息。`
        : `Public status and historical monitoring information for ${name}.`;
    setPageMetadata({
      title: `${name} | ${siteName}`,
      description,
      siteUrl: discoveryConfig.siteUrl,
      canonicalPath: `/services/${encodeURIComponent(groupId)}/${encodeURIComponent(monitorId)}`,
      indexable: true,
    });
  }, [
    d,
    failed,
    group,
    groupId,
    locale,
    monitorId,
    name,
    notFound,
    publicConfig.site.name,
    routeDenied,
  ]);
  if (routeDenied)
    return (
      <>
        {back}
        <div className="empty">{t('notFound')}</div>
      </>
    );
  const chartState = rangeError
    ? 'error'
    : rangeLoading
      ? 'loading'
      : (d?.capabilities.response ?? 'loading');
  return (
    <AnimatedHeight className="detail-stage" contentKey={failed ? 'error' : 'content'}>
      {failed ? (
        <div className="detail-content">
          <MonitorToolbar back={back} refreshControl={refreshControl} />
          <div className="empty" role="status">
            <p>{t('loadError')}</p>
            <p>{errorMessage(q.error, t)}</p>
            <button className="retry" disabled={refresh.busy} onClick={() => void refresh.run()}>
              {t('retry')}
            </button>
          </div>
        </div>
      ) : (
        <MonitorLayout
          back={back}
          refreshControl={refreshControl}
          detail={d ?? undefined}
          range={range}
          rangeLoading={rangeLoading}
          rangeError={rangeError}
          refreshing={q.isFetching}
          notice={!rangeError ? <LoadNotice state={refresh} /> : undefined}
          heading={
            d ? (
              <div className="detail-title">
                <Logo src={d.monitor.logo} name={name} className="service-logo" />
                <div>
                  <div className="detail-name">
                    <h1>
                      <span className="detail-label">{name}</span>
                      <MonitorLink monitor={d.monitor} name={name} subgroup={subgroup} />
                    </h1>
                    <StatusBadge state={d.monitor.state} freshness={d.monitor.freshness} />
                  </div>
                  {d.monitor.description && <p>{localize(d.monitor.description, locale)}</p>}
                </div>
              </div>
            ) : undefined
          }
          tabs={
            d ? (
              <div className="window-tabs" aria-label={t('response')}>
                {(['24h', '7d', '30d'] as Range[]).map((r) => {
                  const supported = d.supportedRanges.includes(r);
                  const button = (
                    <button
                      key={r}
                      aria-pressed={r === range}
                      aria-disabled={!supported}
                      className={r === range ? 'active' : ''}
                      onClick={() => supported && setRange(r)}
                      aria-label={r}
                    >
                      {r}
                    </button>
                  );
                  return supported ? (
                    button
                  ) : (
                    <DataTooltip key={r} content={t('rangeUnsupported')}>
                      {button}
                    </DataTooltip>
                  );
                })}
              </div>
            ) : undefined
          }
          chartState={chartState}
          chart={
            chartState === 'error' ? (
              <div className="empty" role="status">
                <p>{t('loadError')}</p>
                <p>{errorMessage(q.error, t)}</p>
                <button
                  className="retry"
                  disabled={refresh.busy}
                  onClick={() => void refresh.run()}
                >
                  {t('retry')}
                </button>
              </div>
            ) : chartState === 'loading' ? (
              <ChartLoading />
            ) : chartState === 'available' && d ? (
              <ResponseChart
                points={d.response}
                from={windowFrom}
                until={d.fetchedAt}
                animationKey={`${groupId}:${monitorId}:${range}`}
              />
            ) : (
              <div className="empty">
                {t(d?.capabilities.response === 'unsupported' ? 'unsupported' : 'noData')}
              </div>
            )
          }
          historyState={
            rangeLoading ? 'loading' : rangeError ? 'error' : (d?.capabilities.history ?? 'loading')
          }
          history={
            rangeLoading ? (
              <HistoryLoading />
            ) : rangeError ? (
              <p className="muted" role="status">
                {t('loadError')}
              </p>
            ) : d && d.capabilities.history === 'available' ? (
              <>
                <HistoryBars
                  history={d.monitor.history}
                  from={windowFrom}
                  until={d.fetchedAt}
                  sampleIntervalSeconds={d.monitor.sampleIntervalSeconds}
                />
                <div className="history-meta">
                  <span>{time(windowFrom, true)}</span>
                  <span>{t('now')}</span>
                </div>
              </>
            ) : (
              <p className="muted">
                {t(d?.capabilities.history === 'unsupported' ? 'unsupported' : 'noData')}
              </p>
            )
          }
        />
      )}
    </AnimatedHeight>
  );
}
