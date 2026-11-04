'use client';
import { useEffect, useRef, useState } from 'react';
import { Move, X } from 'lucide-react';
import { cropRectangle, encodeProfileCrop, type CropPosition } from '@/lib/profile/crop';

export function ImageCropDialog({ file, kind, onCancel, onConfirm }: { file: File; kind: 'avatar' | 'banner'; onCancel: () => void; onConfirm: (file: File) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const [source, setSource] = useState('');
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [position, setPosition] = useState<CropPosition>({ x: 50, y: 50, zoom: 1 });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const drag = useRef<{ x: number; y: number; position: CropPosition; width: number; height: number } | null>(null);
  const aspect = kind === 'banner' ? 5 : 1;
  useEffect(() => {
    const url = URL.createObjectURL(file);
    const frame = requestAnimationFrame(() => setSource(url));
    const previous = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.current?.showModal();
    return () => { cancelAnimationFrame(frame); URL.revokeObjectURL(url); document.body.style.overflow = previousOverflow; previous?.focus(); };
  }, [file]);
  const crop = cropRectangle(size.width || 1, size.height || 1, aspect, position);
  async function confirm() {
    if (!image.current || !size.width || error) return;
    setBusy(true);
    try { onConfirm(await encodeProfileCrop(image.current, aspect, position, kind === 'banner')); }
    catch (err) { setError(err instanceof Error ? err.message : 'Erro ao recortar a imagem.'); setBusy(false); }
  }
  return <dialog ref={dialog} className="profile-dialog crop-dialog" aria-labelledby="crop-title" onCancel={(event) => { event.preventDefault(); if (!busy) onCancel(); }}>
    <header><div><p>AJUSTE A IMAGEM</p><h2 id="crop-title">{kind === 'banner' ? 'Recortar banner' : 'Recortar foto de perfil'}</h2></div><button type="button" aria-label="Cancelar recorte" onClick={onCancel} disabled={busy}><X size={20}/></button></header>
    <p className="crop-instruction"><Move size={15}/>Arraste para posicionar e ajuste o zoom. Apenas a área em destaque será salva.</p>
    <div className={`crop-preview ${kind === 'avatar' ? 'crop-avatar' : ''}`} style={{ aspectRatio: aspect }}
      onPointerDown={(event) => { if (busy) return; event.currentTarget.setPointerCapture(event.pointerId); const rect = event.currentTarget.getBoundingClientRect(); drag.current = { x: event.clientX, y: event.clientY, position, width: rect.width, height: rect.height }; }}
      onPointerMove={(event) => { const start = drag.current; if (!start) return; setPosition({ ...start.position,
        x: Math.max(0, Math.min(100, start.position.x - (event.clientX - start.x) / start.width * crop.width / Math.max(1, size.width - crop.width) * 100)),
        y: Math.max(0, Math.min(100, start.position.y - (event.clientY - start.y) / start.height * crop.height / Math.max(1, size.height - crop.height) * 100)) }); }}
      onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {source && <img ref={image} src={source} alt="Prévia da área que será salva" draggable={false}
        onLoad={(event) => { const img = event.currentTarget; if (img.naturalWidth * img.naturalHeight > 40_000_000) setError('Escolha uma imagem de até 40 megapixels.'); else setSize({ width: img.naturalWidth, height: img.naturalHeight }); }}
        onError={() => setError('Não foi possível abrir esta imagem.')}
        style={{ width: `${size.width / crop.width * 100}%`, height: `${size.height / crop.height * 100}%`, left: `${-crop.x / crop.width * 100}%`, top: `${-crop.y / crop.height * 100}%` }}/>}<span className="crop-guide" aria-hidden="true"/>
    </div>
    <div className="crop-sliders">{[{ key: 'zoom', label: 'Zoom', min: 1, max: 3, step: .01 }, { key: 'x', label: 'Posição horizontal', min: 0, max: 100, step: 1 }, { key: 'y', label: 'Posição vertical', min: 0, max: 100, step: 1 }].map((control) => <label key={control.key}>{control.label}<input type="range" aria-label={control.label} min={control.min} max={control.max} step={control.step} value={position[control.key as keyof CropPosition]} disabled={busy} onChange={(event) => setPosition((value) => ({ ...value, [control.key]: Number(event.target.value) }))}/></label>)}</div>
    {error && <p role="alert" className="profile-error">{error}</p>}
    <footer><button type="button" className="profile-button" onClick={onCancel} disabled={busy}>Cancelar</button><button type="button" className="profile-button profile-primary" onClick={confirm} disabled={busy || !size.width || !!error}>{busy ? 'Comprimindo…' : 'Usar este recorte'}</button></footer>
  </dialog>;
}
