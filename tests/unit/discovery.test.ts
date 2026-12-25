import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { publicPages } from '../../src/shared/public-pages.ts';
import {
  createDiscoveryFiles,
  normalizeSiteUrl,
  renderHeadMetadata,
  renderPrivacyDocument,
} from '../../scripts/discovery.ts';
import { privacyContent } from '../../src/features/privacy/content.ts';

describe('search discovery files', () => {
  it('accepts only an HTTPS origin for public URLs', () => {
    expect(normalizeSiteUrl('https://status.example.test/')).toBe('https://status.example.test');
    for (const value of [
      'http://status.example.test',
      'https://user:pass@status.example.test',
      'https://status.example.test/path',
      'https://status.example.test/?q=x',
      'not a URL',
    ])
      expect(() => normalizeSiteUrl(value)).toThrow();
  });

  it('states search, user-fetch and training crawler policies separately', () => {
    const files = createDiscoveryFiles('https://status.example.test', 'Example Status');
    for (const bot of [
      'Googlebot',
      'Bingbot',
      'OAI-SearchBot',
      'Claude-SearchBot',
      'PerplexityBot',
    ])
      expect(files.robots).toContain(`User-agent: ${bot}\nAllow: /`);
    for (const bot of ['ChatGPT-User', 'Claude-User', 'Perplexity-User'])
      expect(files.robots).toContain(`User-agent: ${bot}\nAllow: /`);
    for (const bot of ['GPTBot', 'ClaudeBot', 'Google-Extended'])
      expect(files.robots).toContain(`User-agent: ${bot}\nAllow: /`);
    expect(files.robots).toContain('Sitemap: https://status.example.test/sitemap.xml');
  });

  it('lists only the canonical public routes in XML and llms.txt', () => {
    const files = createDiscoveryFiles('https://status.example.test', 'Example Status', [
      'core',
      'external group',
    ]);
    expect(files.sitemap).toContain(`<loc>https://status.example.test${publicPages.home}</loc>`);
    expect(files.sitemap).toContain(`<loc>https://status.example.test${publicPages.privacy}</loc>`);
    expect(files.sitemap).not.toMatch(/<lastmod>|\?g=|\/services\//);
    expect(files.llms).toContain('# Example Status');
    expect(files.llms).toContain('Base URL: https://status.example.test/');
    expect(files.llms).toContain('[状态页](https://status.example.test/)');
    expect(files.llms).toContain('[隐私政策](https://status.example.test/privacy)');
    expect(files.llms).toContain('[robots.txt](https://status.example.test/robots.txt)');
    expect(files.llms).toContain('[sitemap.xml](https://status.example.test/sitemap.xml)');
    expect(files.llms).toContain('[core 数据](https://status.example.test/api/v1/groups/core)');
    expect(files.llms).toContain(
      '[external group 数据](https://status.example.test/api/v1/groups/external%20group)',
    );
    expect(files.llms).toContain(
      'https://raw.githubusercontent.com/TomyJans/UptimePage/master/docs/data-api.md',
    );
    expect(files.llms).not.toContain('PEEKAPING_API_KEY');
  });

  it('renders escaped canonical metadata and truthful WebSite structured data', () => {
    const head = renderHeadMetadata('https://status.example.test', 'Example <Status>');
    expect(head).toContain(
      'content="Example &lt;Status&gt;: current service status and source-provided history. Monitoring and alerts are handled upstream."',
    );
    expect(head).toContain('href="https://status.example.test/"');
    expect(head).toContain('href="https://status.example.test/llms.txt"');
    expect(head).toContain('"@type":"WebSite"');
    expect(head).not.toContain('SearchAction');
  });

  it('renders route-specific canonical, Open Graph URL and WebPage structured data', () => {
    const head = renderHeadMetadata('https://status.example.test', 'Example Status', {
      canonicalPath: '/privacy',
      title: 'Privacy policy | Example Status',
      description: 'Privacy information for Example Status.',
    });
    expect(head).toContain('href="https://status.example.test/privacy"');
    expect(head).toContain('content="https://status.example.test/privacy"');
    expect(head).toContain('<title>Privacy policy | Example Status</title>');
    expect(head).toContain('"@type":"WebPage"');
  });

  it('renders readable privacy copy and route metadata into the static app document', () => {
    const template = readFileSync('index.html', 'utf8');
    const html = renderPrivacyDocument(
      template,
      'https://status.example.test',
      'Example Status',
      privacyContent.en,
    );
    expect(html).toContain('<link rel="canonical" href="https://status.example.test/privacy" />');
    expect(html).toContain('This policy applies to the public status pages on this website.');
    expect(html).toContain('<h1 id="privacy-title">Privacy policy</h1>');
    expect(html).not.toContain('<div id="root"></div>');
  });
});
