'use client';

import { useEffect, useId, useLayoutEffect, useRef } from 'react';
import { SPRINGS, S, atRest, clamp, createEngine, step, tunePreset } from '@/components/kana-keyboard/springs';
import './JellySlider.css';

/**
 * Versão pequena do Jelly slider (designbookmark.com/motion#db-jelly-slider), sem a régua de marcas.
 * A bolinha segue o dedo por uma mola e estica com a velocidade; ao arrastar, uma gota com o valor sobe dela
 * (as duas no mesmo filtro goo, então a gota se solta como líquido e derrete de volta ao soltar).
 * Puxar além das pontas tem resistência de borracha. Molas: as mesmas do `tokens.css` (ver `SPRINGS.slider*`).
 */
export interface JellySliderProps {
  /** 0 a 100. */
  value: number;
  onChange: (value: number) => void;
  /** Ao soltar o dedo ou a tecla: bom para tocar uma amostra do som. */
  onCommit?: (value: number) => void;
  disabled?: boolean;
  label: string;
}

/** R: meio da bolinha (quanto ela anda para dentro do trilho); TR: meia bolinha desenhada (o goo come ~1px da borda). */
const R = 8;
const TR = 9;
/** Raio da gota, centro do trilho dentro do trilho de toque, deslocamento da camada goo, subida da gota. */
const D = 12;
const CY = 12;
const OX = 24;
const OY = 48;
const RISE = -27;
const REST_DROP = 0.5;
const KEY_STEP: Record<string, number> = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5, PageUp: 10, PageDown: -10 };

const rubber = (x: number, min: number, max: number, d = 10) =>
  x < min ? min - (1 - 1 / ((min - x) * 0.55 / d + 1)) * d :
  x > max ? max + (1 - 1 / ((x - max) * 0.55 / d + 1)) * d : x;

export function JellySlider({ value, onChange, onCommit, disabled = false, label }: JellySliderProps) {
  const gooId = `js-goo-${useId().replace(/:/g, '')}`;
  const railRef = useRef<HTMLDivElement>(null);
  const fillRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLDivElement>(null);
  const dropRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLDivElement>(null);
  const hitRef = useRef<HTMLDivElement>(null);
  const syncRef = useRef<(v: number) => void>(() => {});

  const live = useRef({ value, onChange, onCommit, disabled });
  useLayoutEffect(() => { live.current = { value, onChange, onCommit, disabled }; });

  useEffect(() => {
    const rail = railRef.current!, fill = fillRef.current!, thumb = thumbRef.current!;
    const drop = dropRef.current!, dropLabel = labelRef.current!, hit = hitRef.current!;
    let Wd = rail.clientWidth || 0;
    const span = () => Math.max(Wd - 2 * R, 1);
    const toX = (v: number) => R + (v / 100) * span();
    const toV = (x: number) => clamp((x - R) / span(), 0, 1) * 100;

    const v0 = clamp(live.current.value, 0, 100);
    const X = S(toX(v0), ...SPRINGS.sliderFollow);
    const DX = S(toX(v0), ...SPRINGS.sliderLean);
    const DY = S(CY, ...SPRINGS.sliderBubble);
    const DS = S(REST_DROP, ...SPRINGS.sliderBubble);
    const PS = S(1, ...SPRINGS.sliderPress);
    const springs = [X, DX, DY, DS, PS];
    let ratio = v0 / 100, emitted = Math.round(v0);
    let dragging = false, hover = false, lifted = false;

    const engine = createEngine({
      frame(dt) {
        DX.t = X.x;
        if (Wd > 2 * R) ratio = toV(X.t) / 100;
        springs.forEach((s) => step(s, dt));
      },
      render() {
        const x = X.x;
        const st = 1 + Math.min(Math.abs(X.v) / 2400, 0.4);
        thumb.style.transform = `translate(${x - TR + OX}px,${CY - TR + OY}px) scale(${st * PS.x},${PS.x / st})`;
        const tilt = clamp((DX.x - X.x) * 0.9, -28, 28);
        const dTr = `translate(${DX.x - D}px,${DY.x - D}px) rotate(${tilt}deg) scale(${DS.x})`;
        drop.style.transform = `translate(${OX}px,${OY}px) ${dTr}`;
        dropLabel.style.transform = dTr;
        dropLabel.style.opacity = String(clamp((DS.x - 0.7) / 0.25, 0, 1));
        dropLabel.textContent = String(Math.round(toV(x)));
        fill.style.width = `${clamp(x, 0, Math.max(Wd, 0)) * clamp((x - R) / R, 0, 1)}px`;
        hit.style.left = `${x - R}px`;
      },
      busy: () => springs.some((s) => !atRest(s)),
      settle() { springs.forEach((s) => { s.x = s.t; s.v = 0; }); },
    });

    const sync = () => {
      const up = dragging || lifted;
      DY.t = up ? CY + RISE : CY;
      DS.t = up ? 1 : REST_DROP;
      PS.t = dragging ? 1.16 : hover ? 1.08 : 1;
      engine.wake();
    };
    const emit = (v: number) => {
      const next = Math.round(clamp(v, 0, 100));
      if (next === emitted) return;
      emitted = next;
      live.current.onChange(next);
    };
    const localX = (event: PointerEvent) => event.clientX - rail.getBoundingClientRect().left;

    const down = (event: PointerEvent) => {
      if (live.current.disabled) return;
      dragging = true;
      try { rail.setPointerCapture(event.pointerId); } catch {}
      tunePreset(X, SPRINGS.sliderFollow);
      X.t = rubber(localX(event), R, Wd - R);
      emit(toV(X.t));
      sync();
      hit.focus({ preventScroll: true });
    };
    const move = (event: PointerEvent) => {
      if (!dragging) return;
      X.t = rubber(localX(event), R, Wd - R);
      emit(toV(X.t));
      engine.wake();
    };
    const end = () => {
      if (!dragging) return;
      dragging = false;
      tunePreset(X, SPRINGS.sliderRelease);
      X.t = clamp(X.t, R, Wd - R);
      emit(toV(X.t));
      sync();
      live.current.onCommit?.(emitted);
    };
    const enter = (event: PointerEvent) => { if (event.pointerType === 'mouse') { hover = true; sync(); } };
    const leave = () => { hover = false; sync(); };

    const key = (event: KeyboardEvent) => {
      if (live.current.disabled) return;
      const delta = KEY_STEP[event.key];
      const abs = event.key === 'Home' ? 0 : event.key === 'End' ? 100 : undefined;
      if (delta === undefined && abs === undefined) return;
      event.preventDefault();
      const next = abs ?? clamp(emitted + delta, 0, 100);
      tunePreset(X, SPRINGS.sliderGlide);
      X.t = toX(next);
      emit(next);
      lifted = true;
      sync();
    };
    const keyUp = (event: KeyboardEvent) => {
      if (event.key in KEY_STEP || event.key === 'Home' || event.key === 'End') live.current.onCommit?.(emitted);
    };
    const focus = () => { if (hit.matches(':focus-visible')) { lifted = true; sync(); } };
    const blur = () => { lifted = false; sync(); };

    rail.addEventListener('pointerdown', down);
    rail.addEventListener('pointermove', move);
    rail.addEventListener('pointerup', end);
    rail.addEventListener('pointercancel', end);
    rail.addEventListener('pointerenter', enter);
    rail.addEventListener('pointerleave', leave);
    hit.addEventListener('keydown', key);
    hit.addEventListener('keyup', keyUp);
    hit.addEventListener('focus', focus);
    hit.addEventListener('blur', blur);

    // Valor mudado de fora (outra aba, outro controle): desliza até ele sem pular.
    syncRef.current = (v: number) => {
      if (dragging || Math.round(v) === emitted) return;
      emitted = Math.round(v);
      tunePreset(X, SPRINGS.sliderGlide);
      X.t = toX(v);
      engine.wake();
    };

    // A largura é 0 enquanto a janela está escondida: guarda o valor como fração e reposiciona ao medir.
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(() => {
      const w = rail.clientWidth;
      if (!w || w === Wd) return;
      Wd = w;
      X.x = X.t = DX.x = DX.t = toX(ratio * 100);
      X.v = DX.v = 0;
      engine.wake();
    }) : null;
    observer?.observe(rail);
    engine.wake();

    return () => {
      observer?.disconnect();
      engine.stop();
      rail.removeEventListener('pointerdown', down);
      rail.removeEventListener('pointermove', move);
      rail.removeEventListener('pointerup', end);
      rail.removeEventListener('pointercancel', end);
      rail.removeEventListener('pointerenter', enter);
      rail.removeEventListener('pointerleave', leave);
      hit.removeEventListener('keydown', key);
      hit.removeEventListener('keyup', keyUp);
      hit.removeEventListener('focus', focus);
      hit.removeEventListener('blur', blur);
    };
  }, []);

  useEffect(() => { syncRef.current(value); }, [value]);

  return (
    <div className="js" ref={railRef} data-disabled={disabled || undefined}>
      <svg width="0" height="0" className="js-defs" aria-hidden="true">
        <filter id={gooId} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="5" result="b"/>
          <feColorMatrix in="b" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -10" result="g"/>
          <feComposite in="SourceGraphic" in2="g" operator="atop"/>
        </filter>
      </svg>
      <div className="js-track"><div className="js-fill" ref={fillRef}/></div>
      <div className="js-goo" style={{ filter: `url(#${gooId})` }}>
        <div className="js-blob js-drop" ref={dropRef}/>
        <div className="js-blob js-thumb" ref={thumbRef}/>
      </div>
      <div className="js-label" ref={labelRef} aria-hidden="true"/>
      <div
        className="js-hit"
        ref={hitRef}
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(value)}
        aria-disabled={disabled || undefined}
      />
    </div>
  );
}
