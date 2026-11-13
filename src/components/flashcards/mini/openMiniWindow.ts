'use client';

/** Onde baixar o app nativo para Windows (`desktop/`, Rust). Defina `NEXT_PUBLIC_DESKTOP_DOWNLOAD_URL` quando publicar o .exe num lugar público. */
export const DESKTOP_DOWNLOAD_URL = process.env.NEXT_PUBLIC_DESKTOP_DOWNLOAD_URL || 'https://github.com/yaaggo/nihongo-club/releases/latest';

export const MINI_PATH = '/flashcards/mini';
const SIZE = { width: 340, height: 420 };

interface DocumentPictureInPicture { requestWindow(options: { width: number; height: number; disallowReturnToOpener?: boolean }): Promise<Window>; window: Window | null }

/**
 * Abre a janelinha de flashcards. No Chrome e no Edge usa Document Picture-in-Picture: uma janela do sistema, sempre por cima
 * de qualquer programa, com a rota `/flashcards/mini` num iframe (mesma origem: mesmo cookie de sessão, mesmo CSS).
 * Ela vive enquanto a aba que a abriu existir. Sem suporte, abre um popup comum.
 * Precisa ser chamada dentro de um clique (exigência do navegador).
 */
export async function openMiniWindow(): Promise<'pip' | 'popup' | 'blocked'> {
  const pip = (window as Window & { documentPictureInPicture?: DocumentPictureInPicture }).documentPictureInPicture;
  if (pip) {
    try {
      if (pip.window) { pip.window.focus(); return 'pip'; }
      const win = await pip.requestWindow(SIZE);
      const doc = win.document;
      doc.title = 'NihongoClimb · Flashcards';
      doc.body.style.cssText = 'margin:0;background:#07070a;overflow:hidden';
      const frame = doc.createElement('iframe');
      frame.src = `${location.origin}${MINI_PATH}?shell=pip`;
      frame.title = 'Flashcards';
      frame.allow = 'autoplay';
      frame.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;display:block';
      doc.body.append(frame);
      frame.addEventListener('load', () => frame.contentWindow?.focus());
      return 'pip';
    } catch { /* cai no popup */ }
  }
  const popup = window.open(`${MINI_PATH}?shell=popup`, 'nihongo-mini', `popup,width=${SIZE.width},height=${SIZE.height + 40}`);
  return popup ? 'popup' : 'blocked';
}
