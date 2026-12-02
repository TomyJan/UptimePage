import { useScrollChrome } from '../features/scroll/useScrollChrome.ts';
import { BackToTop } from '../features/scroll/BackToTop.tsx';
import { ToastViewport } from '../features/toasts/ToastViewport.tsx';
import { TransitionLink } from '../components/TransitionLink.tsx';
import { lazy, Suspense, type ReactNode } from 'react';
import { MonitorLoading } from '../features/monitor/MonitorLayout.tsx';
const MonitorPage = lazy(() =>
  import('../features/monitor/MonitorPage.tsx').then((m) => ({ default: m.MonitorPage })),
);
import { StatusPage } from '../features/status/StatusPage.tsx';
import { useEffect } from 'react';
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router';
import { Activity } from 'lucide-react';
import { usePublicConfig } from '../data/config.ts';
import { PreferencesMenu } from '../features/preferences/PreferencesMenu.tsx';
import { useCopy } from '../features/preferences/copy.ts';
import { usePreferences } from '../features/preferences/store.ts';
import { localize } from '../features/preferences/locale.ts';
import { Footer } from '../components/Footer.tsx';
import { ResourceBoundary, ResourceNotice } from './ResourceRecovery.tsx';
import { PrivacyPage } from '../features/privacy/PrivacyPage.tsx';
import { CookieNotice } from '../features/privacy/CookieNotice.tsx';
import { usePrivacyCopy } from '../features/privacy/copy.ts';
import discoveryConfig from '../../.generated/discovery-config.ts';
import { setPageMetadata } from './metadata.ts';
import { publicPages } from '../shared/public-pages.ts';
import '../features/privacy/privacy.css';
export function Unavailable() {
  const t = useCopy();
  return (
    <>
      <TransitionLink className="back" to="/">
        ← {t('back')}
      </TransitionLink>
      <div className="empty">{t('notFound')}</div>
    </>
  );
}
export function App({
  children,
  editorUnavailable = false,
}: {
  children?: ReactNode;
  editorUnavailable?: boolean;
}) {
  const publicConfig = usePublicConfig();
  const { preferences, locale } = usePreferences(),
    t = useCopy(),
    chrome = useScrollChrome();
  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme: dark)');
    const sync = () =>
      (document.documentElement.dataset.theme =
        preferences.theme === 'auto' ? (media.matches ? 'dark' : 'light') : preferences.theme);
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, [preferences.theme]);
  return (
    <BrowserRouter>
      <DocumentMetadata />
      <a className="skip" href="#main">
        {t('skip')}
      </a>
      <header className="site-nav" ref={chrome.nav}>
        <div className="nav-inner">
          <TransitionLink to="/" className="brand">
            {publicConfig.site.logo ? (
              <img className="brand-mark" src={publicConfig.site.logo} alt="" />
            ) : (
              <span className="brand-mark">
                <Activity size={23} />
              </span>
            )}
            <span className="brand-name">{localize(publicConfig.site.name, locale)}</span>
          </TransitionLink>
          <div className="nav-links">
            {publicConfig.site.nav.map((item) => (
              <a key={item.href} href={item.href} target={item.newTab ? '_blank' : undefined}>
                {localize(item.label, locale)}
              </a>
            ))}
          </div>
          <PreferencesMenu />
        </div>
      </header>
      <main id="main" className="shell" tabIndex={-1}>
        <ResourceNotice />
        <ResourceBoundary editorUnavailable={editorUnavailable}>
          <Routes>
            <Route path={publicPages.home} element={<StatusPage />} />
            <Route path={publicPages.privacy} element={<PrivacyPage />} />
            <Route
              path="/services/:groupId/:monitorId"
              element={
                <Suspense fallback={<MonitorLoading />}>
                  <MonitorPage />
                </Suspense>
              }
            />
            <Route path="*" element={<Unavailable />} />
          </Routes>
        </ResourceBoundary>
      </main>
      <footer className="site-footer">
        <Footer
          value={localize(publicConfig.site.footer, locale)}
          commit={publicConfig.build.commit}
          commitUrl={publicConfig.build.commitUrl}
        />
      </footer>
      <CookieNotice />
      <BackToTop visible={chrome.topVisible} onClick={chrome.toTop} />
      <ToastViewport topVisible={chrome.topVisible} />
      {children}
    </BrowserRouter>
  );
}

function DocumentMetadata() {
  const publicConfig = usePublicConfig();
  const { locale } = usePreferences();
  const location = useLocation();
  const privacy = usePrivacyCopy();
  useEffect(() => {
    const name = localize(publicConfig.site.name, locale);
    const path = location.pathname.length > 1 ? location.pathname.replace(/\/+$/, '') : '/';
    const detail = /^\/services\/[^/]+\/[^/]+$/.test(path);
    const known = path === publicPages.home || path === publicPages.privacy || detail;
    const title = path === publicPages.privacy ? `${privacy.title} | ${name}` : name;
    const description =
      path === publicPages.privacy
        ? privacy.introduction
        : locale === 'zh-CN'
          ? `${name}：公开展示已配置服务的当前状态和来源提供的历史数据。`
          : `${name}: current service status and source-provided history.`;
    document.documentElement.lang = locale;
    const editorSession = new URLSearchParams(location.search).get('configeditor') === 'on';
    setPageMetadata({
      title,
      description,
      siteUrl: discoveryConfig.siteUrl,
      canonicalPath: known ? path : null,
      indexable: known && !editorSession,
    });
  }, [
    locale,
    location.pathname,
    location.search,
    privacy.introduction,
    privacy.title,
    publicConfig.site.name,
  ]);
  return null;
}
