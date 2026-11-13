'use client';

import { usePathname } from 'next/navigation';

export type FrostLevel = 'light' | 'medium' | 'heavy';

/**
 * Intensidade da camada fosca sobre o wallpaper (resultado do estudo de caso: o cenário precisa
 * continuar reconhecível em todas as telas; só muda o quanto ele é "apagado"):
 * - light: telas de cenário (jornada, aprender, início);
 * - medium: telas de navegação e leitura (login/cadastro, rankings, perfil);
 * - heavy: telas de atividade/foco (exercícios, desafio, escrita).
 */
export function frostLevelFor(pathname: string): FrostLevel {
  if (
    pathname === '/dashboard' ||
    pathname === '/duels' ||
    /^\/stage\/[^/]+$/.test(pathname) ||
    /^\/stage\/[^/]+\/module\/[^/]+$/.test(pathname) ||
    /^\/stage\/[^/]+\/learn\/[^/]+$/.test(pathname)
  ) {
    return 'light';
  }
  if (/^\/stage\/[^/]+\/(exercise|challenge)\//.test(pathname) || pathname.endsWith('/write') || pathname === '/flashcards/mini') {
    return 'heavy';
  }
  return 'medium';
}

/**
 * Fundo único do site: wallpaper + camada fosca. Vive no layout raiz, então não remonta
 * nem redimensiona ao navegar; só a intensidade da camada fosca muda (com transição).
 */
export function AppBackground() {
  const pathname = usePathname();

  return (
    <div aria-hidden className="fixed inset-0 -z-10 pointer-events-none bg-[#07070a]">
      <div
        className="absolute inset-0 bg-cover bg-center bg-no-repeat"
        // A janelinha de flashcards é estreita: o recorte fica na lua e no Fuji, que no centro da imagem ficariam de fora.
        style={{ backgroundImage: "url('/images/japanese-night-bg.webp')", ...(pathname === '/flashcards/mini' ? { backgroundPosition: '74% 38%' } : {}) }}
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(90deg, rgba(5,5,7,.7) 0%, rgba(5,5,7,.35) 30%, rgba(5,5,7,.05) 60%, rgba(5,5,7,0) 100%), linear-gradient(180deg, rgba(5,5,7,.45) 0%, rgba(5,5,7,0) 25%, rgba(5,5,7,.2) 100%)',
        }}
      />
      <div
        className="absolute right-[5%] sm:right-[12%] top-[-30px] w-[520px] h-[460px] animate-moon"
        style={{ background: 'radial-gradient(circle at 50% 45%, rgba(190,40,45,.22), transparent 65%)' }}
      />
      <div className="frost" data-level={frostLevelFor(pathname)} />
    </div>
  );
}
