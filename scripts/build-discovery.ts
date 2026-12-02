import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import site from '../.generated/discovery-config.ts';
import { createDiscoveryFiles, renderHeadMetadata, renderPrivacyDocument } from './discovery.ts';

const outputDirectory = resolve(process.env.UPTIMEPAGE_BUILD_DIR ?? 'dist');
const indexPath = resolve(outputDirectory, 'index.html');
const start = '<!-- UPTIMEPAGE_DISCOVERY_META_START -->';
const end = '<!-- UPTIMEPAGE_DISCOVERY_META_END -->';
const html = await readFile(indexPath, 'utf8');
const startIndex = html.indexOf(start);
const endIndex = html.indexOf(end, startIndex + start.length);
if (startIndex < 0 || endIndex < 0)
  throw new Error('Discovery metadata markers are missing from index.html');
const metadata = renderHeadMetadata(site.siteUrl, site.siteName);
const output = `${html.slice(0, startIndex)}${metadata}${html.slice(endIndex + end.length)}`;
await writeFile(indexPath, output);
await writeFile(
  resolve(outputDirectory, 'privacy.html'),
  renderPrivacyDocument(html, site.siteUrl, site.siteName),
);

const files = createDiscoveryFiles(site.siteUrl, site.siteName, site.groupIds);
await mkdir(outputDirectory, { recursive: true });
await Promise.all([
  writeFile(resolve(outputDirectory, 'robots.txt'), files.robots),
  writeFile(resolve(outputDirectory, 'sitemap.xml'), files.sitemap),
  writeFile(resolve(outputDirectory, 'llms.txt'), files.llms),
]);
console.log('Generated robots.txt, sitemap.xml, llms.txt and canonical metadata.');
