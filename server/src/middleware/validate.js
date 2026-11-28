/**
 * Validate request parts with zod schemas. Parsed (coerced + defaulted) values replace the raw ones.
 * Express 5 exposes req.query as a getter, so it is redefined as a plain value.
 */
export const validate = (schemas) => (req, _res, next) => {
  if (schemas.params) schemas.params.parse(req.params ?? {});
  if (schemas.query) {
    const parsed = schemas.query.parse(req.query ?? {});
    Object.defineProperty(req, 'query', { value: parsed, writable: true, configurable: true, enumerable: true });
  }
  if (schemas.body) req.body = schemas.body.parse(req.body ?? {});
  next();
};
