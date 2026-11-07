import { describe, expect, it } from 'vitest';
import { normalizeSiteUrl, siteUrl } from '../site-url';

describe('endereço do site', () => {
  it('aceita com ou sem https:// e ignora a barra final', () => {
    expect(normalizeSiteUrl('https://nihongoclimb.vercel.app')?.href).toBe('https://nihongoclimb.vercel.app/');
    expect(normalizeSiteUrl('nihongoclimb.vercel.app')?.href).toBe('https://nihongoclimb.vercel.app/');   // o erro que derrubou o deploy
    expect(normalizeSiteUrl('  https://nihongoclimb.vercel.app//  ')?.href).toBe('https://nihongoclimb.vercel.app/');
    expect(normalizeSiteUrl('http://localhost:3000')?.href).toBe('http://localhost:3000/');
  });
  it('valor vazio ou inválido vira null em vez de lançar erro', () => {
    for (const bad of [undefined, '', '   ', 'https://', 'http://exa mple.com']) expect(normalizeSiteUrl(bad)).toBeNull();
  });
  it('usa a variável do app, depois a da Vercel, depois a reserva', () => {
    expect(siteUrl({ NEXT_PUBLIC_APP_URL: 'nihongoclimb.vercel.app', NODE_ENV: 'production' }).origin).toBe('https://nihongoclimb.vercel.app');
    expect(siteUrl({ NEXT_PUBLIC_APP_URL: 'http://localhost:3000', VERCEL_PROJECT_PRODUCTION_URL: 'meu-app.vercel.app', NODE_ENV: 'production' }).origin).toBe('https://meu-app.vercel.app');
    expect(siteUrl({ NEXT_PUBLIC_APP_URL: 'lixo://', NODE_ENV: 'production' }).origin).toBe('https://nihongoclimb.vercel.app');
    expect(siteUrl({ NODE_ENV: 'development' }).origin).toBe('http://localhost:3000');
  });
});
