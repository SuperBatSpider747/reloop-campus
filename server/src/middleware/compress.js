import zlib from 'node:zlib';

const MIN_BYTES = 1024;
const COMPRESSIBLE = /json|text|javascript|svg|xml/i;

/**
 * Zero-dependency Brotli / Gzip response compression middleware for JSON, HTML, and SVG.
 * Shrinks API payloads by ~65-80% without adding external npm packages.
 */
export function compress(req, res, next) {
  if (req.method === 'HEAD') return next();
  const accept = String(req.headers['accept-encoding'] || '');
  const encoding = accept.includes('br') ? 'br' : accept.includes('gzip') ? 'gzip' : null;
  if (!encoding) return next();

  const origJson = res.json.bind(res);
  res.json = (payload) => {
    const raw = Buffer.from(JSON.stringify(payload));
    if (raw.length < MIN_BYTES || res.headersSent) return origJson(payload);

    const compressed = encoding === 'br' ? zlib.brotliCompressSync(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 } }) : zlib.gzipSync(raw, { level: 6 });
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Encoding', encoding);
    res.setHeader('Vary', 'Accept-Encoding');
    res.setHeader('Content-Length', compressed.length);
    return res.send(compressed);
  };

  const origSend = res.send.bind(res);
  res.send = (body) => {
    if (res.headersSent || res.getHeader('Content-Encoding')) return origSend(body);
    const ct = String(res.getHeader('Content-Type') || '');
    if (!COMPRESSIBLE.test(ct) || typeof body !== 'string' || body.length < MIN_BYTES) return origSend(body);

    const raw = Buffer.from(body);
    const compressed = encoding === 'br' ? zlib.brotliCompressSync(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 } }) : zlib.gzipSync(raw, { level: 6 });
    res.setHeader('Content-Encoding', encoding);
    res.setHeader('Vary', 'Accept-Encoding');
    res.setHeader('Content-Length', compressed.length);
    return origSend(compressed);
  };

  next();
}
