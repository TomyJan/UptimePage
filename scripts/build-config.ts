import { mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { splitConfig } from '../config/schema.ts';
import { buildMetadata } from './build-metadata.ts';
import { readConfig } from './config-source.ts';
import { normalizeSiteUrl } from './discovery.ts';
const execFileAsync = promisify(execFile);
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value !== null && typeof value === 'object')
    return `{${Object.entries(value)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`)
      .join(',')}}`;
  return JSON.stringify(value);
}
const config = await readConfig();
const siteUrl = normalizeSiteUrl(process.env.UPTIMEPAGE_SITE_URL ?? 'https://status.tomys.top');
const version = createHash('sha256').update(canonical(config)).digest('hex');
let commit = process.env.UPTIMEPAGE_COMMIT?.trim() ?? '';
if (!commit) {
  try {
    commit = (await execFileAsync('git', ['rev-parse', 'HEAD'])).stdout.trim();
  } catch {
    commit = '';
  }
}
const { publicConfig, serverConfig } = splitConfig(config, version, buildMetadata(commit));
await mkdir('.generated', { recursive: true });
const siteName = typeof config.site.name === 'string' ? config.site.name : config.site.name.en;
await writeFile(
  '.generated/discovery-config.ts',
  `// Generated; do not edit.\nexport default ${JSON.stringify({ siteUrl, siteName, groupIds: publicConfig.groups.map((group) => group.id) }, null, 2)};\n`,
);
for (const [name, data] of [
  ['public', publicConfig],
  ['server', serverConfig],
] as const) {
  const header =
    name === 'public'
      ? "import type { PublicConfig } from '../src/shared/config.ts';\nconst config:PublicConfig = "
      : "import type { ServerConfig } from '../src/server/config.ts';\nconst config:ServerConfig = ";
  await writeFile(
    `.generated/${name}-config.ts`,
    `// Generated; do not edit.\n${header}${JSON.stringify(data, null, 2)};\nexport default config;\n`,
  );
}
console.log(`Configuration generated (${version.slice(0, 8)})`);
