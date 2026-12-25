import { publicPages } from '../src/shared/public-pages.ts';
import { privacyContent } from '../src/features/privacy/content.ts';

export function normalizeSiteUrl(value: string): string {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error('UPTIMEPAGE_SITE_URL must be a valid HTTPS origin');
  }
  if (
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    url.pathname !== '/' ||
    url.search ||
    url.hash
  )
    throw new Error(
      'UPTIMEPAGE_SITE_URL must be an HTTPS origin without path, query or credentials',
    );
  return url.origin;
}

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function escapeHtml(value: string): string {
  return escapeXml(value);
}

function xmlUrl(origin: string, path: string): string {
  return `${origin}${path === '/' ? '/' : path}`;
}

export function renderHeadMetadata(
  origin: string,
  siteName: string,
  page: { canonicalPath?: string; title?: string; description?: string } = {},
): string {
  const canonical = `${origin}${page.canonicalPath ?? '/'}`;
  const title = page.title ?? siteName;
  const description =
    page.description ??
    `${siteName}: current service status and source-provided history. Monitoring and alerts are handled upstream.`;
  const structured = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': page.canonicalPath ? 'WebPage' : 'WebSite',
    name: title,
    url: canonical,
    description,
  }).replaceAll('<', '\\u003c');
  return [
    `<title>${escapeHtml(title)}</title>`,
    `<meta name="description" content="${escapeHtml(description)}" />`,
    `<link rel="canonical" href="${canonical}" />`,
    `<link rel="describedby" href="${origin}/llms.txt" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:title" content="${escapeHtml(title)}" />`,
    `<meta property="og:description" content="${escapeHtml(description)}" />`,
    `<meta property="og:url" content="${canonical}" />`,
    `<script type="application/ld+json">${structured}</script>`,
  ].join('\n    ');
}

export function renderPrivacyDocument(
  indexHtml: string,
  origin: string,
  siteName: string,
  copy: (typeof privacyContent)['en'] = privacyContent.en,
) {
  const start = '<!-- UPTIMEPAGE_DISCOVERY_META_START -->';
  const end = '<!-- UPTIMEPAGE_DISCOVERY_META_END -->';
  const startIndex = indexHtml.indexOf(start);
  const endIndex = indexHtml.indexOf(end, startIndex + start.length);
  if (startIndex < 0 || endIndex < 0)
    throw new Error('Discovery metadata markers are missing from index.html');
  let html = `${indexHtml.slice(0, startIndex)}${renderHeadMetadata(origin, siteName, {
    canonicalPath: '/privacy',
    title: `${copy.title} | ${siteName}`,
    description: copy.introduction,
  })}${indexHtml.slice(endIndex + end.length)}`;
  const root = '<div id="root"></div>';
  if (!html.includes(root)) throw new Error('App root is missing from index.html');
  const article = `<article class="privacy-page" aria-labelledby="privacy-title"><a class="back" href="/">${escapeHtml(copy.back)}</a><header class="privacy-heading"><h1 id="privacy-title">${escapeHtml(copy.title)}</h1><p>${escapeHtml(copy.introduction)}</p><span class="privacy-updated">${escapeHtml(copy.updated)}</span></header><div class="privacy-content">${copy.sections.map((section) => `<section><h2>${escapeHtml(section.title)}</h2><p>${escapeHtml(section.body)}</p></section>`).join('')}</div></article>`;
  return html.replace(root, `<div id="root">${article}</div>`);
}

export function createDiscoveryFiles(origin: string, siteName: string, groupIds: string[] = []) {
  const safeName = siteName.replace(/[\r\n]+/g, ' ').trim();
  const group = (userAgent: string) => `User-agent: ${userAgent}\nAllow: /\n`;
  const robots = `# Public pages and rendering resources are crawlable; robots.txt is not access control.\n${group('*')}\n# Search and indexing crawlers.\n${group('Googlebot')}${group('Bingbot')}${group('OAI-SearchBot')}${group('Claude-SearchBot')}${group('PerplexityBot')}\n# Model-training crawlers; the current public policy allows them.\n${group('GPTBot')}${group('ClaudeBot')}${group('Google-Extended')}\n# User-requested page retrieval.\n${group('ChatGPT-User')}${group('Claude-User')}${group('Perplexity-User')}\nSitemap: ${origin}/sitemap.xml\n`;
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${publicPages.sitemap.map((path) => `  <url>\n    <loc>${escapeXml(xmlUrl(origin, path))}</loc>\n  </url>`).join('\n')}\n</urlset>\n`;
  const apiLinks = groupIds
    .map(
      (id) =>
        `- [${id} 数据](${origin}/api/v1/groups/${encodeURIComponent(id)}): 当前状态与近期历史。`,
    )
    .join('\n');
  const llms = `# ${safeName}\n\n> 公开状态页，用于查看已配置服务的当前状态和来源提供的监控历史。\n\nBase URL: ${origin}/\n\n本站仅展示监控数据；检测、告警和数据留存由上游监控服务提供。监控数据可能延迟、暂不可用或不受支持，缺失值不代表正常。\n\n## 公开页面\n\n- [状态页](${origin}${publicPages.home})：查看服务分组、当前状态和监控详情。\n- [隐私政策](${origin}${publicPages.privacy})：了解本站的隐私与访问信息处理说明。\n\n## 机器可读入口\n\n- [robots.txt](${origin}/robots.txt)：公开抓取规则和 sitemap 入口。\n- [sitemap.xml](${origin}/sitemap.xml)：本站允许索引的页面清单。\n\n## 公开监控数据\n\n${apiLinks}\n\n## 项目文档\n\n- [项目说明](https://raw.githubusercontent.com/TomyJans/UptimePage/master/README.md)：项目范围与部署说明。\n- [数据与 HTTP API](https://raw.githubusercontent.com/TomyJans/UptimePage/master/docs/data-api.md)：公开数据结构及来源能力说明。\n- [配置字段](https://raw.githubusercontent.com/TomyJans/UptimePage/master/docs/configuration.md)：站点、分组和监控来源配置。\n\n## 内容边界\n\n- 本站支持简体中文和英文。\n- 页面内容由构建时配置及上游 Peekaping、UptimeRobot 数据生成。\n- 状态页是只读展示，不提供监控管理或告警功能。\n`;
  return { robots, sitemap, llms };
}
