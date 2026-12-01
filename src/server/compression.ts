import { gzip } from 'node:zlib';
import { promisify } from 'node:util';

const compress = promisify(gzip);

function acceptsGzip(value: string | null) {
  const encodings = (value ?? '').split(',').map((entry) => {
    const [name, ...parameters] = entry.trim().toLowerCase().split(';');
    const quality = parameters.map((parameter) => parameter.trim()).find((p) => p.startsWith('q='));
    const weight = quality ? quality.slice(2) : '1';
    return {
      name,
      accepted: /^(?:0(?:\.\d{0,3})?|1(?:\.0{0,3})?)$/.test(weight) && Number(weight) > 0,
    };
  });
  return (
    (encodings.find((e) => e.name === 'gzip') ?? encodings.find((e) => e.name === '*'))?.accepted ??
    false
  );
}

/** Compress only the public JSON transport; runtime cache entries remain unchanged. */
export async function compressJsonResponse(
  request: Request,
  response: Response,
): Promise<Response> {
  if (
    request.method !== 'GET' ||
    !response.body ||
    response.headers.has('content-encoding') ||
    !/^application\/json(?:;|$)/i.test(response.headers.get('content-type') ?? '')
  )
    return response;
  const compressionHint = request.headers.get('x-uptimepage-accept-encoding')?.trim().toLowerCase();
  const vary = response.headers.get('vary');
  if (vary?.trim() !== '*') {
    const existing = new Set((vary ?? '').split(',').map((entry) => entry.trim().toLowerCase()));
    const required = ['Accept-Encoding'];
    if (compressionHint === 'gzip') required.push('X-UptimePage-Accept-Encoding');
    const missing = required.filter((header) => !existing.has(header.toLowerCase()));
    if (missing.length)
      response.headers.set('vary', [...(vary ? [vary] : []), ...missing].join(', '));
  }
  if (compressionHint !== 'gzip' && !acceptsGzip(request.headers.get('accept-encoding')))
    return response;
  const bytes = new Uint8Array(await response.arrayBuffer());
  let compressed: Buffer | null = null;
  if (bytes.length >= 1024) {
    try {
      compressed = await compress(bytes, { level: 1 });
    } catch {
      // Compression is an optimization; retain the valid uncompressed response.
    }
  }
  if (!compressed || compressed.length >= bytes.length)
    return new Response(bytes, { status: response.status, headers: response.headers });
  const headers = new Headers(response.headers);
  headers.set('content-encoding', 'gzip');
  headers.set('content-length', String(compressed.length));
  return new Response(new Uint8Array(compressed), { status: response.status, headers });
}
