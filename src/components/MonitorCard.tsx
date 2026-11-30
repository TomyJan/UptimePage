import { AnimatedHeight } from './AnimatedHeight.tsx';
import { HistoryLoading, Skeleton } from './Loading.tsx';
import { TransitionLink } from './TransitionLink.tsx';
import { useLocation } from 'react-router';
import { ChevronRight, CircleAlert } from 'lucide-react';
import { DataTooltip } from './DataTooltip.tsx';
import type { MonitorSummary } from '../shared/contracts.ts';
import { Logo } from './Logo.tsx';
import { MonitorLink } from './MonitorLink.tsx';
import { StatusBadge } from './StatusBadge.tsx';
import { localize } from '../features/preferences/locale.ts';
import { usePreferences } from '../features/preferences/store.ts';
import { useCopy } from '../features/preferences/copy.ts';
import { HistoryBars, UptimeMetric } from '../features/status/HistoryBars.tsx';
import { formatMetric } from '../features/status/history.ts';
export function MonitorCard({
  monitor: m,
  until,
  refreshing = false,
  initialHeight,
  subgroup = 'all',
  failed = false,
}: {
  monitor?: MonitorSummary;
  until: string;
  refreshing?: boolean;
  initialHeight?: number;
  subgroup?: string;
  failed?: boolean;
}) {
  const { locale } = usePreferences(),
    t = useCopy(),
    location = useLocation(),
    name = m ? localize(m.name, locale) : '';
  return (
    <article
      className={`monitor loading-surface ${m ? '' : 'monitor-loading'}`}
      data-status={m?.state}
      aria-busy={!m || refreshing}
      aria-hidden={!m || undefined}
    >
      <AnimatedHeight
        initialHeight={initialHeight}
        observeResize={initialHeight !== undefined}
        contentKey={m ? m.id : 'loading'}
      >
        <div className="monitor-grid">
          {!m ? (
            <>
              <div className="monitor-identity">
                <Skeleton className="service-logo" />
                <div className="identity-text">
                  <Skeleton className="skeleton-name" />
                </div>
              </div>
              <Skeleton className="state skeleton-badge" />
              <div className="history">
                <HistoryLoading labels={false} />
              </div>
              <div className="metric uptime">
                <Skeleton />
              </div>
              <div className="metric latency">
                <Skeleton />
                <small>{t('response')}</small>
              </div>
              <span className="arrow" />
            </>
          ) : (
            <>
              <div className="monitor-identity">
                <Logo src={m.logo} name={name} className="service-logo" />
                <div className="identity-text">
                  <div className="monitor-name-row">
                    <TransitionLink
                      className="monitor-name card-link"
                      to={`/services/${encodeURIComponent(m.groupId)}/${encodeURIComponent(m.id)}${subgroup === 'all' ? '' : `?s=${encodeURIComponent(subgroup)}`}`}
                      state={{ returnTo: location.pathname + location.search }}
                      aria-label={name}
                    >
                      {name}
                    </TransitionLink>
                    <MonitorLink monitor={m} name={name} subgroup={subgroup} />
                    {(failed || m.freshness === 'unavailable') && (
                      <DataTooltip content={t('loadError')}>
                        <button
                          type="button"
                          className="monitor-load-error"
                          aria-label={t('loadError')}
                        >
                          <CircleAlert size={14} aria-hidden="true" />
                        </button>
                      </DataTooltip>
                    )}
                  </div>
                  {m.description && (
                    <div className="monitor-description">{localize(m.description, locale)}</div>
                  )}
                </div>
              </div>
              <StatusBadge state={m.state} freshness={m.freshness} />
              <div className="history">
                <HistoryBars
                  history={m.history}
                  until={until}
                  sampleIntervalSeconds={m.sampleIntervalSeconds}
                  deferOffscreen
                />
              </div>
              <UptimeMetric metric={m.uptime24h} />
              <div className="metric latency">
                <strong>{formatMetric(m.responseMs, ' ms')}</strong>
                <small>{t('response')}</small>
              </div>
              <ChevronRight size={14} className="arrow" aria-hidden="true" />
            </>
          )}
        </div>
      </AnimatedHeight>
    </article>
  );
}
