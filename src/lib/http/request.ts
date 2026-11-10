export class RequestError extends Error {
  constructor(message: string, readonly status = 400, readonly headers: Record<string, string> = {}) { super(message); }
}

export function assertSameOrigin(request: Request): void {
  const origin = request.headers.get('origin');
  if ((origin && origin !== new URL(request.url).origin) || request.headers.get('sec-fetch-site') === 'cross-site') throw new RequestError('Origem inválida.', 403);
}

/** Enforce the actual streamed size, including chunked bodies without Content-Length. */
export async function readBody(request: Request, maxBytes = 16_384): Promise<Uint8Array> {
  if (Number(request.headers.get('content-length')) > maxBytes) throw new RequestError('Requisição muito grande.', 413);
  const reader = request.body?.getReader();
  if (!reader) throw new RequestError('Requisição vazia.');
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        // Cancellation can wait on another tee branch or an upstream that never closes.
        void reader.cancel().catch(()=>undefined);
        throw new RequestError('Requisição muito grande.', 413);
      }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const body = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { body.set(chunk, offset); offset += chunk.byteLength; }
  return body;
}

export async function readJson(request: Request, maxBytes = 16_384): Promise<Record<string, unknown>> {
  assertSameOrigin(request);
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') throw new RequestError('Envie os dados em JSON.', 415);
  const bytes = await readBody(request, maxBytes);
  let data: unknown;
  try { data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)); }
  catch { throw new RequestError('Dados inválidos.'); }
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new RequestError('Dados inválidos.');
  return data as Record<string, unknown>;
}

export async function readFormData(request:Request,maxBytes:number):Promise<FormData>{
  assertSameOrigin(request);
  const type=request.headers.get('content-type')??'';
  if(!type.toLowerCase().startsWith('multipart/form-data;'))throw new RequestError('Envie um formulário de imagem válido.',415);
  const bytes=await readBody(request,maxBytes);
  try{return await new Response(bytes as BodyInit,{headers:{'Content-Type':type}}).formData();}
  catch{throw new RequestError('Formulário inválido.');}
}

export function requestErrorResponse(error: unknown, fallback: string): Response {
  if (error instanceof RequestError) return Response.json({ error: error.message }, { status: error.status, headers: { 'Cache-Control': 'no-store', ...error.headers } });
  return Response.json({ error: fallback }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
}
