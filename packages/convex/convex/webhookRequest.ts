// Shared plumbing for the bearer-token webhooks under `/api/*`: the token check, the size limit and
// JSON decoding. Each webhook owns its own fields, secret and responses.

export type FieldError = { field: string; message: string };

async function sha256(value: string) {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)));
}

/** Constant-time bearer check. The default Convex runtime has no `node:crypto`, so this compares digests by hand. */
export async function isAuthorizedBearerRequest(request: Request, secret: string | undefined) {
  if (!secret) return false;
  const match = /^Bearer ([^\s]+)$/u.exec(request.headers.get('authorization') ?? '');
  if (!match) return false;
  const [given, expected] = await Promise.all([sha256(match[1]!), sha256(secret)]);
  let difference = 0;
  for (let index = 0; index < expected.length; index += 1) difference |= given[index]! ^ expected[index]!;
  return difference === 0;
}

export function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

export function errorResponse(status: number, errors: FieldError[]) {
  return jsonResponse(status, { errors });
}

/** Reads a JSON body of at most `maxBytes`, or the 413/400 response to send instead. */
export async function readJsonBody(
  request: Request,
  maxBytes: number
): Promise<{ ok: true; payload: unknown } | { ok: false; response: Response }> {
  const tooLarge = () => ({
    ok: false as const,
    response: errorResponse(413, [{ field: 'request', message: `Body must be ${maxBytes / 1024} KB or smaller` }])
  });
  if (Number(request.headers.get('content-length') ?? 0) > maxBytes) return tooLarge();
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.byteLength > maxBytes) return tooLarge();

  try {
    return { ok: true, payload: JSON.parse(new TextDecoder().decode(bytes)) };
  } catch {
    return {
      ok: false,
      response: errorResponse(400, [{ field: 'request', message: 'Body must be valid JSON' }])
    };
  }
}

/** Reads a trimmed text field. Records an error and returns undefined when it is missing (if required), not text, or too long. */
export function readTextField(
  fields: Record<string, unknown>,
  field: string,
  { required, max }: { required: boolean; max: number },
  errors: FieldError[],
  errorField: string = field
) {
  const raw = fields[field];
  if (raw === undefined || raw === null) {
    if (required) errors.push({ field: errorField, message: `${field} is required` });
    return undefined;
  }
  if (typeof raw !== 'string') {
    errors.push({ field: errorField, message: `${field} must be a string` });
    return undefined;
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    if (required) errors.push({ field: errorField, message: `${field} is required` });
    return undefined;
  }
  if (trimmed.length > max) {
    errors.push({ field: errorField, message: `${field} must be ${max} characters or fewer` });
    return undefined;
  }
  return trimmed;
}
