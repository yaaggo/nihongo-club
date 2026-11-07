/** Aceita "https://dominio", "http://dominio" ou só "dominio" (erro comum ao preencher a variável); nunca lança erro. */
export function normalizeSiteUrl(value: string | undefined): URL | null {
  let text = (value ?? '').trim();
  while (text.endsWith('/') && !text.endsWith('://')) text = text.slice(0, -1);
  if (!text) return null;
  try {
    const url = new URL(text.includes('://') ? text : 'https://' + text);
    return ['http:', 'https:'].includes(url.protocol) && url.hostname ? url : null;
  } catch { return null; }
}

/**
 * Endereço público do site (usado para montar o link absoluto da imagem de compartilhamento). Ordem: `NEXT_PUBLIC_APP_URL` (se não for
 * localhost) → domínio de produção que a Vercel informa → endereço de reserva. Valor inválido nunca derruba o build.
 */
export function siteUrl(env: Record<string, string | undefined> = process.env): URL {
  const configured = normalizeSiteUrl(env.NEXT_PUBLIC_APP_URL);
  if (configured && !['localhost', '127.0.0.1'].includes(configured.hostname)) return configured;
  const vercel = normalizeSiteUrl(env.VERCEL_PROJECT_PRODUCTION_URL);
  if (vercel) return vercel;
  return new URL(env.NODE_ENV === 'production' ? 'https://nihongoclimb.vercel.app' : 'http://localhost:3000');
}
