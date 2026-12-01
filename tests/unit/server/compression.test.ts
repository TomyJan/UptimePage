import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { gunzipSync } from 'node:zlib';
import { createCloudApiHandler } from '../../../src/server/cloud-runtime.ts';
import { config } from '../../fixtures/server.ts';

beforeEach(() => {
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.stubGlobal('fetch', async (input: RequestInfo | URL) => {
    if (String(input).includes('/_uptimepage/cache')) return new Response(null, { status: 404 });
    return Response.json({
      stat: 'ok',
      monitors: Array.from({ length: 50 }, (_, index) => ({
        id: index + 1,
        friendly_name: `Public service ${index + 1}`,
        status: 2,
        interval: 300,
        custom_uptime_ratio: '100',
        response_times: [],
        logs: [],
      })),
      pagination: { total: 50 },
    });
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function groupResponse(encoding?: string, compressionHint?: string) {
  const cfg = config();
  cfg.groups[0].subgroups[0].monitorIds = ['*'];
  return createCloudApiHandler(cfg)({
    request: new Request('https://preview.test/api/v1/groups/core', {
      headers: {
        ...(encoding === undefined ? {} : { 'accept-encoding': encoding }),
        ...(compressionHint === undefined
          ? {}
          : { 'x-uptimepage-accept-encoding': compressionHint }),
      },
    }),
    env: { KEY: 'private-test-key' },
  });
}

it('compresses a cloud snapshot without changing its public contract or cache policy', async () => {
  const response = await groupResponse('br, gzip, deflate');
  expect(response.status).toBe(200);
  expect(response.headers.get('content-encoding')).toBe('gzip');
  expect(response.headers.get('x-uptimepage-function-content-encoding')).toBe('gzip');
  expect(response.headers.get('vary')).toContain('Accept-Encoding');
  expect(response.headers.get('cache-control')).toBe('no-store');
  expect(response.headers.get('server-timing')).toContain('total;dur=');
  const compressed = Buffer.from(await response.arrayBuffer());
  const text = gunzipSync(compressed).toString('utf8');
  expect(JSON.parse(text).monitors).toHaveLength(50);
  expect(text).not.toContain('private-test-key');
  expect(compressed.length).toBeLessThan(Buffer.byteLength(text) / 2);
  expect(response.headers.get('content-length')).toBe(String(compressed.length));
});

it.each([undefined, 'br', 'gzip;q=0', 'gzip;q=0, *;q=1', '*;q=0', 'gzip;q=invalid'])(
  'retains readable JSON when gzip is not accepted (%s)',
  async (encoding) => {
    const response = await groupResponse(encoding);
    expect(response.headers.get('content-encoding')).toBeNull();
    expect(response.headers.get('x-uptimepage-function-content-encoding')).toBe('identity');
    expect(response.headers.get('vary')).toContain('Accept-Encoding');
    expect((await response.json()).monitors).toHaveLength(50);
  },
);

it.each(['GZip; q=0.5', '*;q=0.5', 'br;q=1, gzip;q=0.1'])(
  'accepts supported nonzero gzip weights (%s)',
  async (encoding) => {
    const response = await groupResponse(encoding);
    expect(response.headers.get('content-encoding')).toBe('gzip');
    expect(
      JSON.parse(gunzipSync(Buffer.from(await response.arrayBuffer())).toString()).groupId,
    ).toBe('core');
  },
);

it('uses the same-origin compression hint when the platform omits Accept-Encoding', async () => {
  const response = await groupResponse(undefined, 'gzip');
  expect(response.headers.get('content-encoding')).toBe('gzip');
  expect(response.headers.get('vary')).toContain('X-UptimePage-Accept-Encoding');
  expect(response.headers.get('x-uptimepage-function-content-encoding')).toBe('gzip');
  expect(JSON.parse(gunzipSync(Buffer.from(await response.arrayBuffer())).toString()).groupId).toBe(
    'core',
  );
});

it('keeps small health responses uncompressed', async () => {
  const response = await createCloudApiHandler(config())({
    request: new Request('https://preview.test/api/v1/health', {
      headers: { 'accept-encoding': 'gzip' },
    }),
  });
  expect(response.headers.get('content-encoding')).toBeNull();
  expect(await response.json()).toEqual({ status: 'ok' });
});
