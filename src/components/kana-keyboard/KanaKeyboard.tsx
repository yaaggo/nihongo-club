'use client';

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { KANA_ROWS, KEYS, keyLabel, visibleChoices, type KanaChoice, type KeySpec } from './layout';
import { appendKana, backspace, cycleMark, toggleSmall } from './kana-input';
import { GOO, SPRINGS, S, atRest, clamp, createEngine, step, tune, tunePreset, type Spring, type Timer } from './springs';
import './KanaKeyboard.css';

/**
 * Teclado de kana no padrão dos teclados japoneses de celular, com duas animações de referência:
 * - Morph tooltip: no hover, a seleção e o tooltip viajam entre as teclas, esticando e mudando de largura.
 * - Goo menu: ao tocar numa tecla de linha, os kanas dela saem em leque acima da tecla, como gotas que se soltam.
 *
 * Uso: aperte e deslize até o kana (estilo flick), ou toque na tecla e depois no kana.
 * Componente isolado: não conhece exercícios; quem usa controla o texto por `value`/`onChange`.
 */
export interface KanaKeyboardProps {
  value: string;
  onChange: (next: string) => void;
  /** Kana já aprendidos. Sem isso, todos aparecem. Linhas sem nenhum kana aprendido ficam apagadas. */
  learned?: readonly string[];
  /** Mostra a tecla ゛゜ (が, ぱ…). */
  dakuten?: boolean;
  /** Mostra a tecla 小 (っ, ゃ…). */
  small?: boolean;
  maxLength?: number;
  disabled?: boolean;
  className?: string;
}

/** Diâmetro da bolha, espaço entre bolhas e folga entre a tecla e a fileira de bolhas. */
const BS = 54;
const BUBBLE_GAP = 8;
const MIN_SPACING = 36;
const FAN_GAP = 6;
const ARCH = 14;
/** Quanto o espaço do leque se estende acima do teclado (o leque da primeira fileira sai por cima). */
const OFF = 150;
const MAX_BUBBLES = 5;
const KEY_RADIUS = 16;
const TIP_H = 34;
const TIP_GAP = 12;
const TAP_SLOP = 10;

interface Rect { x: number; y: number; w: number; h: number }
interface Target { label: number; rect: Rect; radius: number; tip: boolean }
interface Fan { keyIdx: number; rect: Rect; cx: number; cy: number; choices: KanaChoice[]; enabled: boolean[]; homes: { x: number; y: number }[]; sticky: boolean }
interface Bubble { x: Spring; y: Spring; s: Spring; pending: { t: number; pos: { x: number; y: number }; k: number; c: number } | null; on: boolean; home: { x: number; y: number } }
interface Pressed { id: number; kind: 'row' | 'fn' | 'bubble'; keyIdx: number; x0: number; y0: number; moved: boolean; bubble: number }

export function KanaKeyboard({ value, onChange, learned, dakuten = true, small = true, maxLength, disabled = false, className = '' }: KanaKeyboardProps) {
  const gooId = `kk-goo-${useId().replace(/:/g, '')}`;
  const rootRef = useRef<HTMLDivElement>(null);
  const keyRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const labRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const blobRefs = useRef<(HTMLDivElement | null)[]>([]);
  const bubRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const hlRef = useRef<HTMLElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const tailRef = useRef<HTMLElement>(null);
  const gooRef = useRef<HTMLDivElement>(null);
  const originBlobRef = useRef<HTMLDivElement>(null);
  const originFaceRef = useRef<HTMLSpanElement>(null);
  const measureRef = useRef<() => void>(() => {});

  const [open, setOpen] = useState(false);
  const [fanKey, setFanKey] = useState<number | null>(null);

  const live = useRef({ value, onChange, learned, dakuten, small, maxLength, disabled });
  useLayoutEffect(() => {
    live.current = { value, onChange, learned, dakuten, small, maxLength, disabled };
  });

  const isOff = (key: KeySpec) => {
    if (disabled) return true;
    if (key.kind === 'dakuten') return !dakuten;
    if (key.kind === 'small') return !small;
    if (key.kind === 'row') return visibleChoices(KANA_ROWS.find(row => row.id === key.id)!, learned).length === 0;
    return false;
  };

  const keyLabels = useMemo(() => KEYS.map(key => keyLabel(key)), []);
  const fanChoices = useMemo(() => {
    const key = fanKey === null ? null : KEYS[fanKey];
    const row = key ? KANA_ROWS.find(item => item.id === key.id) : null;
    return row ? row.choices : [];
  }, [fanKey]);
  /** Kana do leque que o aluno já pode usar; os outros aparecem apagados, só mostrando onde estarão. */
  const fanEnabled = useMemo(() => fanChoices.map(choice => !learned || learned.includes(choice.char)), [fanChoices, learned]);

  // Largura dos rótulos muda com o texto (linha aprendida pela metade, kana do leque): remede depois de cada troca.
  useLayoutEffect(() => {
    measureRef.current();
  }, [keyLabels, fanChoices]);

  useEffect(() => {
    const root = rootRef.current!;
    const keyEls = keyRefs.current as HTMLButtonElement[];
    const labEls = labRefs.current as HTMLSpanElement[];
    const blobEls = blobRefs.current as HTMLDivElement[];
    const bubEls = bubRefs.current as HTMLButtonElement[];
    const hl = hlRef.current!, tip = tipRef.current!, tail = tailRef.current!, goo = gooRef.current!;
    const originBlob = originBlobRef.current!, originFace = originFaceRef.current!;

    // Molas. Valores de shared/tokens.css (ver springs.ts).
    const TL = S(0, ...SPRINGS.lead), TR = S(0, ...SPRINGS.lead), TX = S(0, ...SPRINGS.tail), TY = S(0, 260, 24);
    const HL = S(0, ...SPRINGS.lead), HR = S(0, ...SPRINGS.lead), HT = S(0, ...SPRINGS.lead), HB = S(0, ...SPRINGS.lead);
    const HRAD = S(KEY_RADIUS, ...SPRINGS.fade);
    const A = S(0, 420, 24);
    const TO = S(TIP_H - 9, ...SPRINGS.fade);  // posição da cauda em relação ao topo do balão (embaixo dele; em cima quando o balão vai para baixo do alvo)
    const TA = S(0, ...SPRINGS.fade);  // só alguns alvos têm tooltip (小, わ e as bolhas)
    const OP = S(0, ...SPRINGS.fade), OS = S(1, ...SPRINGS.pop);
    const labs = labEls.map(() => ({ o: S(0, ...SPRINGS.fade), dir: 0, w: 96 }));
    const keyP = KEYS.map(() => S(1, ...SPRINGS.pop));
    const bubs: Bubble[] = Array.from({ length: MAX_BUBBLES }, () => ({
      x: S(0), y: S(0), s: S(0.5, 420, 22), pending: null, on: false, home: { x: 0, y: 0 },
    }));
    const all: Spring[] = [TL, TR, TX, TY, TO, HL, HR, HT, HB, HRAD, A, TA, OP, OS, ...labs.map(l => l.o), ...keyP, ...bubs.flatMap(b => [b.x, b.y, b.s])];

    let cur = -1;
    let curC: { x: number; y: number } | null = null;
    let hideT: Timer | null = null;
    let closeT: Timer | null = null;
    let fan: Fan | null = null;
    let isOpen = false;
    let pressed: Pressed | null = null;
    let repeatT: ReturnType<typeof setTimeout> | null = null;
    let rootW = root.clientWidth;
    let gooOn = false;

    const rootRect = () => root.getBoundingClientRect();
    // Espaço livre acima do teclado dentro da moldura que recorta o conteúdo (ViewportFit). Sem moldura, sem limite.
    const roomAbove = () => {
      const clip = root.closest<HTMLElement>('.exercise-fit-size');
      if (!clip) return Infinity;
      return Math.max(0, (rootRect().top - clip.getBoundingClientRect().top) / (rootRect().width / (root.offsetWidth || 1) || 1));
    };
    // Telas de pergunta encolhem o conteúdo com transform: scale (ViewportFit). Tudo aqui é medido em pixels locais.
    const scale = () => rootRect().width / (root.offsetWidth || 1) || 1;
    const keyRect = (i: number): Rect => {
      const r = keyEls[i].getBoundingClientRect(), b = rootRect(), k = scale();
      return { x: (r.left - b.left) / k, y: (r.top - b.top) / k, w: r.width / k, h: r.height / k };
    };
    const offKey = (i: number) => keyEls[i].hasAttribute('data-off');

    // ── Tooltip e seleção que viajam (Morph tooltip) ──────────────────────────────────────────────
    const place = (t: Target, snap: boolean) => {
      const c = t.rect.x + t.rect.w / 2, half = labs[t.label].w / 2;
      // O balão vai em cima do alvo; sem espaço em cima (o recorte da moldura o cortaria), vai embaixo.
      const above = t.rect.y - TIP_GAP - TIP_H >= -roomAbove() + 2;
      const to: [Spring, number][] = [
        [TL, c - half], [TR, c + half], [TX, c], [TY, above ? t.rect.y - TIP_GAP - TIP_H : t.rect.y + t.rect.h + TIP_GAP],
        [TO, above ? TIP_H - 9 : -3],
        [HL, t.rect.x], [HR, t.rect.x + t.rect.w], [HT, t.rect.y], [HB, t.rect.y + t.rect.h], [HRAD, t.radius],
      ];
      to.push([TA, t.tip ? 1 : 0]);
      to.forEach(([s, v]) => { s.t = v; if (snap) { s.x = v; s.v = 0; } });
    };
    const keyTarget = (i: number): Target => ({ label: i, rect: keyRect(i), radius: KEY_RADIUS, tip: keyEls[i].hasAttribute('data-tip') });
    const bubbleTarget = (i: number): Target => {
      const h = fan!.homes[i];
      return { label: KEYS.length + i, rect: { x: h.x - BS / 2, y: h.y - BS / 2, w: BS, h: BS }, radius: BS / 2, tip: true };
    };

    const point = (t: Target) => {
      engine.cancel(hideT); hideT = null;
      if (t.label === cur) { A.t = 1; engine.wake(); return; }
      const c = { x: t.rect.x + t.rect.w / 2, y: t.rect.y + t.rect.h / 2 };
      if (A.x < 0.3 || !curC) {
        // Nada na tela ainda: aparece onde é preciso.
        place(t, true);
        labs.forEach((l, k) => { l.o.x = l.o.t = k === t.label ? 1 : 0; l.o.v = 0; l.dir = 0; });
      } else {
        const dx = c.x - curC.x, dy = c.y - curC.y;
        const right = dx >= 0, down = dy >= 0;
        const lead = SPRINGS.lead, trail = SPRINGS.trail;
        [TR, HR].forEach(s => tunePreset(s, right ? lead : trail));
        [TL, HL].forEach(s => tunePreset(s, right ? trail : lead));
        tunePreset(HB, down ? lead : trail);
        tunePreset(HT, down ? trail : lead);
        place(t, false);
        const dir = Math.abs(dx) > 3 ? Math.sign(dx) : Math.sign(dy);
        labs.forEach((l, k) => {
          if (k === t.label) { l.dir = dir; l.o.t = 1; }
          else if (l.o.t === 1) { l.dir = -dir; l.o.t = 0; }
        });
      }
      cur = t.label; curC = c; A.t = 1;
      engine.wake();
    };
    const hideNow = () => {
      engine.cancel(hideT); hideT = null;
      A.t = 0; cur = -1; curC = null;
      engine.wake();
    };
    // Sair espera um instante: atravessar o vão entre teclas não faz piscar.
    const leave = () => {
      engine.cancel(hideT);
      hideT = engine.after(0.14, () => { hideT = null; A.t = 0; cur = -1; curC = null; });
    };

    // ── Leque de kana (Goo menu) ─────────────────────────────────────────────────────────────────
    const hitBubble = (clientX: number, clientY: number) => {
      if (!isOpen || !fan) return -1;
      const b = rootRect(), k = scale(), x = (clientX - b.left) / k, y = (clientY - b.top) / k;
      let best = -1, bestD = Infinity;
      fan.homes.forEach((h, i) => {
        if (!fan!.enabled[i]) return;
        const d = Math.hypot(x - h.x, y - h.y);
        if (d < BS / 2 + 12 && d < bestD) { bestD = d; best = i; }
      });
      return best;
    };

    const openFan = (keyIdx: number, sticky: boolean): boolean => {
      const key = KEYS[keyIdx];
      const row = KANA_ROWS.find(item => item.id === key.id);
      if (!row) return false;
      const choices = row.choices;
      const learnedNow = live.current.learned;
      const enabled = choices.map(choice => !learnedNow || learnedNow.includes(choice.char));
      if (!enabled.some(Boolean)) return false;
      if (isOpen) closeFan(true);
      engine.cancel(closeT); closeT = null;

      rootW = root.clientWidth;
      const rect = keyRect(keyIdx);
      const cx = rect.x + rect.w / 2, cy = rect.y + rect.h / 2;
      // Em tela estreita a fileira se aperta (as bolhas encostam e o goo as funde) em vez de passar da borda e ser cortada.
      const n = choices.length;
      const spacing = n > 1 ? Math.min(BS + BUBBLE_GAP, Math.max(MIN_SPACING, (rootW - 8 - BS) / (n - 1))) : 0;
      const lo = BS / 2 + 4, hi = rootW - BS / 2 - 4;
      let xs = choices.map((_, i) => cx + (i - (n - 1) / 2) * spacing);
      // A fileira inteira desliza para dentro do teclado quando a tecla está na borda.
      const shift = Math.min(xs[0], ...xs) < lo ? lo - Math.min(...xs) : Math.max(...xs) > hi ? hi - Math.max(...xs) : 0;
      xs = xs.map(v => v + shift);
      const mid = (n - 1) / 2;
      const homes = choices.map((_, i) => {
        const arch = mid === 0 ? ARCH : (1 - ((i - mid) / mid) ** 2) * ARCH;
        return { x: xs[i], y: rect.y - FAN_GAP - BS / 2 - arch };
      });
      fan = { keyIdx, rect, cx, cy, choices, enabled, homes, sticky };
      isOpen = true;

      bubs.forEach((b, i) => {
        if (i < n) {
          b.on = true;
          b.home = { x: homes[i].x - cx, y: homes[i].y - cy };
          b.pending = { t: (i * GOO.staggerMs) / 1000, pos: b.home, k: SPRINGS.gooOut[0], c: SPRINGS.gooOut[1] };
          b.s.t = 1; tune(b.s, 520, 22);
        } else {
          b.on = false; b.pending = null; b.s.t = 0.5;
        }
      });
      OP.t = 1; OS.v -= 1.5;
      hideNow();
      setFanKey(keyIdx);
      setOpen(true);
      engine.wake();
      return true;
    };

    function closeFan(instant = false) {
      if (!isOpen || !fan) return;
      isOpen = false;
      const n = fan.choices.length;
      setOpen(false);
      hideNow();
      if (instant) {
        bubs.forEach(b => {
          b.pending = null; b.on = false;
          b.x.x = b.x.t = b.y.x = b.y.t = 0; b.x.v = b.y.v = 0; b.s.x = b.s.t = 0.5; b.s.v = 0;
        });
        OP.x = OP.t = 0; OP.v = 0;
      } else {
        bubs.forEach((b, i) => {
          if (!b.on) return;
          b.pending = { t: ((n - 1 - i) * GOO.staggerMs * 0.66) / 1000, pos: { x: 0, y: 0 }, k: SPRINGS.gooIn[0], c: SPRINGS.gooIn[1] };
          b.s.t = 0.5; tune(b.s, 420, 30);
        });
        engine.cancel(closeT);
        closeT = engine.after(0.34, () => { closeT = null; OP.t = 0; });
      }
      engine.wake();
    }

    const commit = (i: number) => {
      if (!fan || !fan.enabled[i]) return;
      const f = fan;
      const { value: current, onChange: emit, maxLength: max } = live.current;
      emit(appendKana(current, f.choices[i].char, max));
      bubs[i].s.v += 4;
      keyP[f.keyIdx].v += 3;
      engine.after(0.08, () => closeFan());
      engine.wake();
    };

    // ── Teclas de função ─────────────────────────────────────────────────────────────────────────
    const fire = (keyIdx: number) => {
      const { value: current, onChange: emit } = live.current;
      const kind = KEYS[keyIdx].kind;
      const next = kind === 'back' ? backspace(current) : kind === 'dakuten' ? cycleMark(current) : toggleSmall(current);
      if (next === current) { keyP[keyIdx].v -= 6; engine.wake(); return; }  // nada a mudar: a tecla treme
      emit(next);
    };
    const stopRepeat = () => { if (repeatT) { clearTimeout(repeatT); clearInterval(repeatT); repeatT = null; } };
    const startRepeat = (keyIdx: number) => {
      stopRepeat();
      repeatT = setTimeout(() => {
        repeatT = setInterval(() => fire(keyIdx), 70) as unknown as ReturnType<typeof setTimeout>;
      }, 380);
    };

    // ── Ponteiro (mouse, toque e caneta) ─────────────────────────────────────────────────────────
    const keyUnder = (target: EventTarget | null) => {
      const el = (target as Element | null)?.closest?.('[data-key]') as HTMLElement | null;
      return el ? Number(el.dataset.key) : -1;
    };
    const capture = (e: PointerEvent) => { try { (e.target as Element).setPointerCapture(e.pointerId); } catch { /* sem captura: segue sem */ } };

    const onDown = (e: PointerEvent) => {
      if (live.current.disabled || !e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
      engine.wake();
      if (isOpen) {
        const hit = hitBubble(e.clientX, e.clientY);
        if (hit > -1) {
          pressed = { id: e.pointerId, kind: 'bubble', keyIdx: fan!.keyIdx, x0: e.clientX, y0: e.clientY, moved: false, bubble: hit };
          capture(e);
          point(bubbleTarget(hit));
          bubs[hit].s.t = 0.92;
          return;
        }
        // Tocar de novo na tecla que abriu o leque fecha o leque.
        const same = fan!.keyIdx === keyUnder(e.target);
        closeFan();
        if (same) { keyP[fan!.keyIdx].v -= 3; return; }
      }
      const idx = keyUnder(e.target);
      if (idx < 0 || offKey(idx)) return;
      capture(e);
      tune(keyP[idx], 500, 18); keyP[idx].t = 0.93;
      if (KEYS[idx].kind === 'row') {
        pressed = { id: e.pointerId, kind: 'row', keyIdx: idx, x0: e.clientX, y0: e.clientY, moved: false, bubble: -1 };
        openFan(idx, false);
      } else {
        pressed = { id: e.pointerId, kind: 'fn', keyIdx: idx, x0: e.clientX, y0: e.clientY, moved: false, bubble: -1 };
        fire(idx);
        if (KEYS[idx].kind === 'back') startRepeat(idx);
      }
    };

    const onMove = (e: PointerEvent) => {
      if (pressed) {
        if (e.pointerId !== pressed.id) return;
        if (Math.hypot(e.clientX - pressed.x0, e.clientY - pressed.y0) > TAP_SLOP) pressed.moved = true;
        if (pressed.kind === 'fn') return;
        const hit = hitBubble(e.clientX, e.clientY);
        if (hit > -1) point(bubbleTarget(hit)); else leave();
        bubs.forEach((b, i) => { if (b.on) { b.s.t = i === hit ? (pressed!.kind === 'bubble' ? 0.92 : 1.12) : 1; } });
        engine.wake();
        return;
      }
      if (e.pointerType === 'touch' || live.current.disabled) return;
      if (isOpen) {
        const hit = hitBubble(e.clientX, e.clientY);
        if (hit > -1) point(bubbleTarget(hit)); else leave();
        bubs.forEach((b, i) => { if (b.on) b.s.t = i === hit ? 1.12 : 1; });
        engine.wake();
        return;
      }
      const idx = keyUnder(e.target);
      if (idx > -1 && !offKey(idx)) point(keyTarget(idx));
    };

    const onUp = (e: PointerEvent) => {
      if (!pressed || e.pointerId !== pressed.id) return;
      const p = pressed;
      pressed = null;
      stopRepeat();
      keyP[p.keyIdx].t = 1; keyP[p.keyIdx].v += 3;
      bubs.forEach(b => { if (b.on) b.s.t = 1; });
      const hit = e.type === 'pointerup' ? hitBubble(e.clientX, e.clientY) : -1;
      if (p.kind === 'row') {
        if (hit > -1) commit(hit);                       // soltou sobre uma bolha: escolheu (flick)
        else if (!p.moved && e.type === 'pointerup') fan!.sticky = true;  // toque: o leque fica aberto para escolher
        else closeFan();
      } else if (p.kind === 'bubble') {
        if (hit === p.bubble) commit(hit);
      }
      engine.wake();
    };

    const onLeave = () => { if (!pressed) leave(); };

    // ── Teclado físico e leitores de tela ────────────────────────────────────────────────────────
    const onClick = (e: MouseEvent) => {
      if (e.detail !== 0 || live.current.disabled) return;  // clique de ponteiro já foi tratado acima
      const bub = (e.target as Element).closest('[data-bub]') as HTMLElement | null;
      if (bub) { commit(Number(bub.dataset.bub)); return; }
      const idx = keyUnder(e.target);
      if (idx < 0 || offKey(idx)) return;
      if (KEYS[idx].kind === 'row') {
        if (isOpen && fan?.keyIdx === idx) { closeFan(); return; }
        if (openFan(idx, true)) requestAnimationFrame(() => bubEls[fan?.enabled.findIndex(Boolean) ?? 0]?.focus());
      } else fire(idx);
    };
    const onKey = (e: KeyboardEvent) => {
      if (!isOpen || !fan) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        const idx = fan.keyIdx;
        closeFan();
        keyEls[idx]?.focus();
        return;
      }
      const bub = (e.target as Element).closest?.('[data-bub]') as HTMLElement | null;
      if (!bub) return;
      const i = Number(bub.dataset.bub), step1 = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (step1) {
        e.preventDefault();
        let j = i + step1;
        while (j >= 0 && j < fan.choices.length && !fan.enabled[j]) j += step1;
        if (j < 0 || j >= fan.choices.length) return;
        bubEls[j]?.focus();
        point(bubbleTarget(j));
      }
    };
    const onFocusIn = (e: FocusEvent) => {
      const bub = (e.target as Element).closest?.('[data-bub]') as HTMLElement | null;
      if (bub && isOpen && fan) { point(bubbleTarget(Number(bub.dataset.bub))); return; }
      const idx = keyUnder(e.target);
      if (idx > -1 && !isOpen && !offKey(idx) && (e.target as Element).matches(':focus-visible')) point(keyTarget(idx));
    };
    const onFocusOut = () => { if (!isOpen) leave(); };
    const onDocDown = (e: PointerEvent) => { if (isOpen && !root.contains(e.target as Node)) closeFan(); };

    // ── Quadro a quadro ──────────────────────────────────────────────────────────────────────────
    const frame = (dt: number) => {
      bubs.forEach(b => {
        if (b.pending && (b.pending.t -= dt) <= 0) {
          const p = b.pending; b.pending = null;
          tune(b.x, p.k, p.c); tune(b.y, p.k, p.c);
          b.x.t = p.pos.x; b.y.t = p.pos.y;
        }
        step(b.x, dt); step(b.y, dt); step(b.s, dt);
      });
      [TL, TR, TX, TY, TO, HL, HR, HT, HB, HRAD, A, TA, OP, OS].forEach(s => step(s, dt));
      labs.forEach(l => step(l.o, dt));
      keyP.forEach(p => step(p, dt));
    };

    const render = () => {
      // Tooltip e cauda (largura segue o rótulo; fica dentro do teclado e a cauda continua apontando).
      const a = clamp(A.x, 0, 1.15), op = clamp(A.x, 0, 1), tipOp = op * clamp(TA.x, 0, 1);
      const l0 = Math.min(TL.x, TR.x - 30), w = TR.x - l0;
      const l = clamp(l0, 4, Math.max(4, rootW - w - 4));
      tip.style.width = `${w.toFixed(2)}px`;
      tip.style.opacity = tipOp.toFixed(3);
      const below = TO.t < 10, slide = below ? -1 : 1;
      tip.style.transformOrigin = below ? '50% -40%' : '50% 140%';
      tip.style.transform = `translate(${l.toFixed(2)}px,${(TY.x + (1 - a) * 6 * slide).toFixed(2)}px) scale(${(0.72 + 0.28 * a).toFixed(4)})`;
      const tx = clamp(TX.x, l + 12, l + w - 12);
      tail.style.opacity = tipOp.toFixed(3);
      tail.style.transform = `translate(${(tx - 6).toFixed(2)}px,${(TY.x + TO.x + (1 - a) * 8 * slide).toFixed(2)}px) rotate(45deg) scale(${a.toFixed(3)})`;
      // Seleção esticada.
      const x0 = Math.min(HL.x, HR.x - 20), x1 = Math.max(HR.x, x0 + 20);
      const y0 = Math.min(HT.x, HB.x - 20), y1 = Math.max(HB.x, y0 + 20);
      hl.style.opacity = op.toFixed(3);
      hl.style.width = `${(x1 - x0).toFixed(2)}px`;
      hl.style.height = `${(y1 - y0).toFixed(2)}px`;
      hl.style.borderRadius = `${Math.max(HRAD.x, 4).toFixed(2)}px`;
      hl.style.transform = `translate(${x0.toFixed(2)}px,${y0.toFixed(2)}px)`;
      labs.forEach((lb, i) => {
        const o = clamp(lb.o.x, 0, 1), el = labEls[i];
        el.style.opacity = o.toFixed(3);
        el.style.transform = `translateX(calc(-50% + ${(lb.dir * (1 - o) * 14).toFixed(2)}px))`;
        el.style.filter = o > 0.02 && o < 0.98 ? `blur(${((1 - o) * 3).toFixed(2)}px)` : 'none';
      });
      keyEls.forEach((el, i) => { el.style.transform = Math.abs(keyP[i].x - 1) < 0.001 ? '' : `scale(${keyP[i].x.toFixed(4)})`; });

      // Leque: a tecla vira uma gota e as bolhas se soltam dela; o filtro goo funde o que está perto.
      if (!fan) return;
      const originOp = clamp(OP.x, 0, 1);
      const r = fan.rect;
      originBlob.style.opacity = originOp.toFixed(3);
      originBlob.style.width = `${r.w}px`; originBlob.style.height = `${r.h}px`;
      originBlob.style.transform = `translate(${r.x}px,${r.y + OFF}px) scale(${OS.x.toFixed(4)})`;
      originFace.style.opacity = originOp.toFixed(3);
      originFace.style.width = `${r.w}px`; originFace.style.height = `${r.h}px`;
      originFace.style.transform = `translate(${r.x}px,${r.y + OFF}px) scale(${(OS.x * keyP[fan.keyIdx].x).toFixed(4)})`;
      let active = OP.x > 0.02;
      bubs.forEach((b, i) => {
        const bx = fan!.cx + b.x.x, by = fan!.cy + b.y.x + OFF, sc = Math.max(b.s.x, 0);
        const dist = Math.hypot(b.x.x, b.y.x);
        const sp = Math.hypot(b.x.v, b.y.v), st = 1 + Math.min(sp / 2600, 0.32), ang = Math.atan2(b.y.v, b.x.v);
        const shown = b.on && (OP.x > 0.02 || dist > 2);
        if (shown && dist > 2) active = true;
        const blob = blobEls[i], bub = bubEls[i];
        blob.style.visibility = shown ? 'visible' : 'hidden';
        blob.style.transform = `translate(${(bx - BS / 2).toFixed(2)}px,${(by - BS / 2).toFixed(2)}px) rotate(${ang.toFixed(3)}rad) scale(${(sc * st).toFixed(4)},${(sc / st).toFixed(4)})`;
        bub.style.transform = `translate(${(bx - BS / 2).toFixed(2)}px,${(by - BS / 2).toFixed(2)}px) scale(${sc.toFixed(4)})`;
        bub.style.opacity = b.on ? clamp((dist - 18) / 40, 0, 1).toFixed(3) : '0';
      });
      if (active !== gooOn) { gooOn = active; goo.style.filter = active ? `url(#${gooId})` : 'none'; }
    };

    const busy = () => all.some(s => !atRest(s)) || bubs.some(b => b.pending !== null);
    const settle = () => all.forEach(s => { s.x = s.t; s.v = 0; });
    const engine = createEngine({ frame, render, busy, settle });

    const measure = () => {
      labs.forEach((l, i) => { l.w = labEls[i].offsetWidth || l.w; });
    };
    measureRef.current = measure;
    measure();
    if (document.fonts?.ready) document.fonts.ready.then(measure);
    render();

    const ro = new ResizeObserver(() => { rootW = root.clientWidth; if (isOpen) closeFan(true); });
    ro.observe(root);

    root.addEventListener('pointerdown', onDown);
    root.addEventListener('pointermove', onMove);
    root.addEventListener('pointerup', onUp);
    root.addEventListener('pointercancel', onUp);
    root.addEventListener('pointerleave', onLeave);
    root.addEventListener('click', onClick);
    root.addEventListener('keydown', onKey);
    root.addEventListener('focusin', onFocusIn);
    root.addEventListener('focusout', onFocusOut);
    document.addEventListener('pointerdown', onDocDown);
    return () => {
      engine.stop(); stopRepeat(); ro.disconnect();
      root.removeEventListener('pointerdown', onDown);
      root.removeEventListener('pointermove', onMove);
      root.removeEventListener('pointerup', onUp);
      root.removeEventListener('pointercancel', onUp);
      root.removeEventListener('pointerleave', onLeave);
      root.removeEventListener('click', onClick);
      root.removeEventListener('keydown', onKey);
      root.removeEventListener('focusin', onFocusIn);
      root.removeEventListener('focusout', onFocusOut);
      document.removeEventListener('pointerdown', onDocDown);
    };
  }, [gooId]);

  const originFace = fanKey === null ? '' : KEYS[fanKey].face;

  return (
    <div
      ref={rootRef}
      className={`kk ${className}`.trim()}
      data-open={open ? '' : undefined}
      role="group"
      aria-label="Teclado de kana"
    >
      <div className="kk-keys">
        {KEYS.map((key, i) => {
          const off = isOff(key);
          return (
            <button
              key={key.id}
              ref={el => { keyRefs.current[i] = el; }}
              type="button"
              className="kk-key"
              data-key={i}
              data-kind={key.kind}
              data-off={off ? '' : undefined}
              data-tip={keyLabels[i] ? '' : undefined}
              aria-disabled={off || undefined}
              aria-haspopup={key.kind === 'row' ? 'true' : undefined}
              aria-expanded={key.kind === 'row' ? open && fanKey === i : undefined}
              aria-label={key.kind === 'back' ? 'Apagar' : key.kind === 'dakuten' ? 'Dakuten e handakuten' : key.kind === 'small' ? 'Kana pequeno' : `Linha ${KANA_ROWS.find(row => row.id === key.id)?.face ?? ''}`}
              style={{ gridColumn: `${key.col} / span ${key.colSpan ?? 1}`, gridRow: `${key.row} / span ${key.rowSpan ?? 1}` }}
            >
              {key.kind === 'back' ? (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M20 5H9l-7 7 7 7h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2Z" /><path d="m18 9-6 6M12 9l6 6" />
                </svg>
              ) : (
                <span className="kk-face">{key.face}</span>
              )}
            </button>
          );
        })}
      </div>

      <svg width="0" height="0" className="kk-defs" aria-hidden>
        <filter id={gooId} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur in="SourceGraphic" stdDeviation={GOO.blur} result="b" />
          <feColorMatrix in="b" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -10" result="g" />
          <feComposite in="SourceGraphic" in2="g" operator="atop" />
        </filter>
      </svg>

      <div className="kk-space kk-space-goo" aria-hidden>
        <div ref={gooRef} className="kk-goo">
          <div ref={originBlobRef} className="kk-blob kk-blob-origin" />
          {Array.from({ length: MAX_BUBBLES }, (_, i) => (
            <div key={i} ref={el => { blobRefs.current[i] = el; }} className="kk-blob" />
          ))}
        </div>
      </div>

      <i ref={hlRef} className="kk-hl" aria-hidden />

      <div className="kk-space kk-space-ui">
        <span ref={originFaceRef} className="kk-origin-face" aria-hidden>{originFace}</span>
        {Array.from({ length: MAX_BUBBLES }, (_, i) => {
          const choice = fanChoices[i];
          return (
            <button
              key={i}
              ref={el => { bubRefs.current[i] = el; }}
              type="button"
              className="kk-bub"
              data-bub={i}
              tabIndex={open && choice && fanEnabled[i] ? 0 : -1}
              hidden={!choice}
              data-off={choice && !fanEnabled[i] ? '' : undefined}
              aria-disabled={choice && !fanEnabled[i] ? true : undefined}
              aria-label={choice ? `${choice.char} (${choice.romaji})` : undefined}
            >
              {choice?.char}
            </button>
          );
        })}
      </div>

      <i ref={tailRef} className="kk-tail" aria-hidden />
      <div ref={tipRef} className="kk-tip" aria-hidden>
        {keyLabels.map((text, i) => (
          <span key={`k${i}`} ref={el => { labRefs.current[i] = el; }} className="kk-lab">{text}</span>
        ))}
        {Array.from({ length: MAX_BUBBLES }, (_, i) => (
          <span key={`b${i}`} ref={el => { labRefs.current[KEYS.length + i] = el; }} className="kk-lab">{fanChoices[i]?.romaji ?? ''}</span>
        ))}
      </div>
    </div>
  );
}
