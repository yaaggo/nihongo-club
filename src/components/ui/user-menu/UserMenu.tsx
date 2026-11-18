'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown, ChevronRight, LogOut, Settings, ShieldCheck, User } from 'lucide-react';
import type { SessionUser } from '@/types';
import { isAdministrator } from '@/lib/auth/admin';
import { SPRINGS, S, atRest, clamp, createEngine, step, tunePreset, type Spring, type Timer } from '@/components/kana-keyboard/springs';
import { SettingsPanel } from './SettingsPanel';
import './UserMenu.css';

/**
 * Menu da foto de perfil, no movimento do Spring dropdown (designbookmark.com/motion#db-spring-dropdown):
 * a altura do menu é uma mola (cai com um leve overshoot), as linhas caem uma depois da outra e o destaque do hover
 * estica entre as linhas (borda da frente dura, de trás mole). A foto não se mexe.
 *
 * "Configurações" abre uma segunda janela que sai de dentro da linha como uma gota (mesmo filtro goo do teclado de kana):
 * ao lado do menu no computador, embaixo dele no celular. As duas formas ficam no mesmo filtro, então se fundem enquanto
 * estão perto e se separam com um "pescoço" quando a janela se afasta.
 */
const MENU_W = 224;
const SET_W = 320;
/** Espaço entre as janelas em repouso: com o desfoque de 7px elas se separam a partir de ~12px. */
const GAP = 16;
const EDGE = 8;
const STACK_QUERY = '(max-width: 639px)';

interface Rect { x: number; y: number; w: number; h: number }

export function useLogout() {
  const router = useRouter();
  return async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      router.push('/login');
      router.refresh();
    } catch {
      router.push('/login');
    }
  };
}

export function UserMenu({ user, onLogout }: { user: SessionUser; onLogout: () => void }) {
  const pathname = usePathname();
  const uid = useId().replace(/:/g, '');
  const gooId = `um-goo-${uid}`;
  const [open, setOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const admin = isAdministrator(user);

  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const chevRef = useRef<SVGSVGElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const shadeRef = useRef<HTMLDivElement>(null);
  const menuBlobRef = useRef<HTMLDivElement>(null);
  const setBlobRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const setRef = useRef<HTMLDivElement>(null);
  const hlRef = useRef<HTMLElement>(null);
  const settingsItemRef = useRef<HTMLButtonElement>(null);
  const rowChevRef = useRef<SVGSVGElement>(null);
  const ctl = useRef<{ open: (o: boolean) => void; settings: (o: boolean) => void } | null>(null);

  useEffect(() => {
    const root = rootRef.current!, stage = stageRef.current!, shade = shadeRef.current!;
    const menuBlob = menuBlobRef.current!, setBlob = setBlobRef.current!;
    const menuWin = menuRef.current!, setWin = setRef.current!, hl = hlRef.current!, chev = chevRef.current!;
    const rowChev = rowChevRef.current, settingsItem = settingsItemRef.current!;
    const items = [...menuWin.querySelectorAll<HTMLElement>('[data-um-item]')];
    const rows = [...menuWin.querySelectorAll<HTMLElement>('[data-um-row]')];
    const srows = [...setWin.querySelectorAll<HTMLElement>('[data-um-srow]')];
    const settingsIdx = items.indexOf(settingsItem);

    // Molas do Spring dropdown (dropdown.js): H altura, O opacidade, C setinha, HT/HB bordas do destaque, HO destaque.
    const H = S(0, ...SPRINGS.dropHeight), O = S(0, ...SPRINGS.dropFade), C = S(0, ...SPRINGS.chevron);
    const HT = S(0, ...SPRINGS.lead), HB = S(0, ...SPRINGS.lead), HO = S(0, 400, 32);
    const rowS = rows.map(() => S(0, ...SPRINGS.dropRow));
    // Janela de configurações: posição em mola macia, tamanho com um pequeno overshoot (gota assentando).
    const BX = S(0, ...SPRINGS.soft), BY = S(0, ...SPRINGS.soft), BW = S(0, ...SPRINGS.settle), BH = S(0, ...SPRINGS.settle);
    const SO = S(0, ...SPRINGS.fade), SC = S(0, ...SPRINGS.chevron);
    const srowS = srows.map(() => S(0, ...SPRINGS.dropRow));
    const all: Spring[] = [H, O, C, HT, HB, HO, BX, BY, BW, BH, SO, SC, ...rowS, ...srowS];

    let isOpen = false, isSettings = false, hov = -1;
    let L = { W: MENU_W, stack: false, menu: { x: 0, y: 0, w: MENU_W, h: 0 } as Rect, set: { x: 0, y: 0, w: SET_W, h: 0 } as Rect };
    let rowTimers: Timer[] = [], srowTimers: Timer[] = [], blobTimer: Timer | null = null;

    function relayout() {
      const right = root.getBoundingClientRect().right;
      const narrow = typeof matchMedia === 'function' && matchMedia(STACK_QUERY).matches;
      const stack = narrow || right - EDGE < MENU_W + GAP + SET_W;
      const W = stack ? Math.max(MENU_W, Math.min(SET_W, right - EDGE)) : MENU_W + GAP + SET_W;
      const setW = stack ? W : SET_W;
      setWin.style.width = `${setW}px`;
      const mh = menuWin.offsetHeight, sh = setWin.offsetHeight;
      const menu = { x: W - MENU_W, y: 0, w: MENU_W, h: mh };
      const set = stack ? { x: 0, y: mh + GAP, w: setW, h: sh } : { x: 0, y: 0, w: setW, h: sh };
      L = { W, stack, menu, set };
      stage.style.width = `${W}px`;
      stage.style.height = `${stack ? mh + GAP + sh : Math.max(mh, sh)}px`;
      menuWin.style.left = `${menu.x}px`;
      setWin.style.left = `${set.x}px`;
      setWin.style.top = `${set.y}px`;
      root.dataset.layout = stack ? 'stack' : 'side';
    }

    /** Retângulo da linha "Configurações" no espaço da janela: é de onde a janela nova sai e para onde volta. */
    const rowRect = (): Rect => ({ x: L.menu.x + settingsItem.offsetLeft, y: L.menu.y + settingsItem.offsetTop, w: settingsItem.offsetWidth, h: settingsItem.offsetHeight });
    const aimBlob = (r: Rect) => { BX.t = r.x; BY.t = r.y; BW.t = r.w; BH.t = r.h; };
    const snapBlob = (r: Rect) => { [BX, BY, BW, BH].forEach((s, i) => { s.x = s.t = [r.x, r.y, r.w, r.h][i]; s.v = 0; }); };
    const blobMoving = () => !(atRest(BX) && atRest(BY) && atRest(BW) && atRest(BH));

    const engine = createEngine({
      frame(dt) { all.forEach((s) => step(s, dt)); },
      render() {
        const h = Math.max(0, H.x), o = clamp(O.x, 0, 1);
        const sx = 0.9 + 0.1 * clamp(L.menu.h ? H.x / L.menu.h : 0, 0, 1.06);
        const mw = L.menu.w * sx;
        const visible = isOpen || h > 1;
        stage.style.visibility = visible ? 'visible' : 'hidden';
        shade.style.opacity = o.toFixed(3);

        menuBlob.style.transform = `translate(${(L.menu.x + L.menu.w - mw).toFixed(2)}px,${L.menu.y}px)`;
        menuBlob.style.width = `${mw.toFixed(2)}px`;
        menuBlob.style.height = `${h.toFixed(2)}px`;
        menuWin.style.opacity = o.toFixed(3);
        menuWin.style.transform = `scaleX(${sx.toFixed(4)})`;
        menuWin.style.clipPath = `inset(0 0 ${Math.max(0, L.menu.h - h).toFixed(2)}px 0 round 16px)`;
        menuWin.style.pointerEvents = isOpen ? 'auto' : 'none';
        rows.forEach((el, i) => {
          const s = rowS[i].x;
          el.style.opacity = clamp(s, 0, 1).toFixed(3);
          el.style.transform = `translateY(${((s - 1) * 14).toFixed(2)}px)`;
        });
        chev.style.transform = `rotate(${(180 * C.x).toFixed(2)}deg)`;

        const ht = Math.min(HT.x, HB.x - 16), hb = Math.max(HB.x, ht + 16);
        hl.style.opacity = (clamp(HO.x, 0, 1) * o).toFixed(3);
        hl.style.height = `${(hb - ht).toFixed(2)}px`;
        hl.style.transform = `translateY(${ht.toFixed(2)}px)`;

        const showSet = isSettings || blobMoving();
        setBlob.style.visibility = showSet && visible ? 'visible' : 'hidden';
        setBlob.style.transform = `translate(${BX.x.toFixed(2)}px,${BY.x.toFixed(2)}px)`;
        setBlob.style.width = `${Math.max(0, BW.x).toFixed(2)}px`;
        setBlob.style.height = `${Math.max(0, BH.x).toFixed(2)}px`;
        const t = L.set;
        const top = Math.max(0, BY.x - t.y), left = Math.max(0, BX.x - t.x);
        const right = Math.max(0, t.x + t.w - (BX.x + BW.x)), bottom = Math.max(0, t.y + t.h - (BY.x + BH.x));
        setWin.style.visibility = showSet && visible ? 'visible' : 'hidden';
        setWin.style.opacity = (clamp(SO.x, 0, 1) * o).toFixed(3);
        setWin.style.clipPath = `inset(${top.toFixed(2)}px ${right.toFixed(2)}px ${bottom.toFixed(2)}px ${left.toFixed(2)}px round 16px)`;
        setWin.style.pointerEvents = isSettings && isOpen ? 'auto' : 'none';
        srows.forEach((el, i) => {
          const s = srowS[i].x;
          el.style.opacity = clamp(s, 0, 1).toFixed(3);
          el.style.transform = `translateY(${((s - 1) * 10).toFixed(2)}px)`;
        });
        if (rowChev) rowChev.style.transform = `rotate(${(SC.x * (L.stack ? 90 : 180)).toFixed(2)}deg)`;
      },
      busy: () => all.some((s) => !atRest(s)),
      settle() { all.forEach((s) => { s.x = s.t; s.v = 0; }); },
    });

    function hover(i: number, snap = false) {
      if (i < 0 || i >= items.length) return;
      const el = items[i];
      const top = el.offsetTop, bot = top + el.offsetHeight;
      if (snap || hov < 0 || HO.x < 0.05) { HT.x = HT.t = top; HB.x = HB.t = bot; HT.v = HB.v = 0; }
      else if (i !== hov) {
        const down = i > hov;
        tunePreset(down ? HB : HT, SPRINGS.lead);
        tunePreset(down ? HT : HB, SPRINGS.dropTrail);
        HT.t = top; HB.t = bot;
      }
      hov = i; HO.t = 1;
      hl.toggleAttribute('data-danger', el.hasAttribute('data-danger'));
      engine.wake();
    }
    function unhover() {
      if (isSettings) { hover(settingsIdx); return; }
      hov = -1; HO.t = 0; engine.wake();
    }

    function applyOpen(o: boolean) {
      if (isOpen === o) return;
      isOpen = o;
      if (o) relayout();
      H.t = o ? L.menu.h : 0; O.t = o ? 1 : 0; C.t = o ? 1 : 0;
      rowTimers.forEach((t) => engine.cancel(t));
      const n = rowS.length;
      rowTimers = rowS.map((s, i) => engine.after(o ? 0.05 + i * 0.045 : (n - 1 - i) * 0.02, () => { s.t = isOpen ? 1 : 0; }));
      if (!o) { hov = -1; HO.t = 0; }
      engine.wake();
    }

    function applySettings(o: boolean) {
      if (isSettings === o) return;
      isSettings = o;
      srowTimers.forEach((t) => engine.cancel(t));
      engine.cancel(blobTimer);
      const n = srowS.length;
      if (o) {
        relayout();
        if (!blobMoving()) snapBlob(rowRect());
        aimBlob(L.set);
        SC.t = 1;
        blobTimer = engine.after(0.08, () => { SO.t = isSettings ? 1 : 0; });
        srowTimers = srowS.map((s, i) => engine.after(0.12 + i * 0.04, () => { s.t = isSettings ? 1 : 0; }));
        hover(settingsIdx);
      } else {
        SO.t = 0; SC.t = 0;
        srowTimers = srowS.map((s, i) => engine.after((n - 1 - i) * 0.015, () => { s.t = isSettings ? 1 : 0; }));
        blobTimer = engine.after(0.06, () => { if (!isSettings) aimBlob(rowRect()); });
        if (hov === settingsIdx && !menuWin.matches(':hover')) { hov = -1; HO.t = 0; }
      }
      engine.wake();
    }

    ctl.current = { open: applyOpen, settings: applySettings };

    const onEnter = (event: Event) => {
      const i = items.indexOf(event.currentTarget as HTMLElement);
      if (isOpen) hover(i);
    };
    items.forEach((el) => {
      el.addEventListener('pointerenter', onEnter);
      el.addEventListener('pointermove', onEnter);
      el.addEventListener('focus', onEnter);
    });
    menuWin.addEventListener('pointerleave', unhover);

    const onResize = () => {
      if (!isOpen) return;
      relayout();
      H.t = L.menu.h;
      if (isSettings) aimBlob(L.set);
      engine.wake();
    };
    window.addEventListener('resize', onResize);
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(onResize) : null;
    observer?.observe(menuWin);
    observer?.observe(setWin);
    relayout();
    engine.wake();

    return () => {
      engine.stop();
      observer?.disconnect();
      window.removeEventListener('resize', onResize);
      menuWin.removeEventListener('pointerleave', unhover);
      items.forEach((el) => {
        el.removeEventListener('pointerenter', onEnter);
        el.removeEventListener('pointermove', onEnter);
        el.removeEventListener('focus', onEnter);
      });
      ctl.current = null;
    };
  }, [admin]);

  useEffect(() => { ctl.current?.open(open); }, [open]);
  useEffect(() => { ctl.current?.settings(settingsOpen); }, [settingsOpen]);

  // Fecha ao trocar de tela (ajuste durante a renderização, sem efeito).
  const [seenPath, setSeenPath] = useState(pathname);
  if (seenPath !== pathname) { setSeenPath(pathname); setOpen(false); setSettingsOpen(false); }

  // Toque fora fecha; Esc fecha primeiro as configurações, depois o menu.
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (rootRef.current && !event.composedPath().includes(rootRef.current)) { setOpen(false); setSettingsOpen(false); }
    };
    const esc = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (settingsOpen) { setSettingsOpen(false); settingsItemRef.current?.focus(); }
      else { setOpen(false); triggerRef.current?.focus(); }
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', esc); };
  }, [open, settingsOpen]);

  const close = () => { setOpen(false); setSettingsOpen(false); };
  const moveFocus = (event: React.KeyboardEvent) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const list = [...(menuRef.current?.querySelectorAll<HTMLElement>('[data-um-item]') ?? [])];
    if (!list.length) return;
    event.preventDefault();
    const at = list.indexOf(document.activeElement as HTMLElement);
    const next = at < 0 ? 0 : (at + (event.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length;
    list[next].focus();
  };

  const name = user.display_name || user.username || '?';
  return (
    <div className="um" ref={rootRef} data-open={open || undefined}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => { if (open) close(); else setOpen(true); }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' && !open) { event.preventDefault(); setOpen(true); requestAnimationFrame(() => menuRef.current?.querySelector<HTMLElement>('[data-um-item]')?.focus()); }
        }}
        className="flex items-center gap-2 p-1 rounded-full hover:bg-white/5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#e5484d]/60"
        title="Menu do usuário"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={`um-menu-${uid}`}
      >
        <div className="relative w-11 h-11 lg:w-[52px] lg:h-[52px] rounded-full overflow-hidden border-2 border-[#4a3f43] bg-[#151619] shadow-sm">
          {user.avatar_url ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img src={user.avatar_url} alt={user.display_name} className="w-full h-full object-cover"/>
          ) : (
            <div className="w-full h-full flex items-center justify-center text-xs font-semibold text-white">{name.slice(0, 2).toUpperCase()}</div>
          )}
        </div>
        <ChevronDown ref={chevRef} className={`w-3.5 h-3.5 transition-colors ${open ? 'text-white' : 'text-[#A1A1AA]'}`}/>
      </button>

      <div className="um-stage" ref={stageRef}>
        <svg width="0" height="0" className="um-defs" aria-hidden="true">
          <filter id={gooId} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur in="SourceGraphic" stdDeviation="7" result="b"/>
            <feColorMatrix in="b" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -10" result="g"/>
            <feComposite in="SourceGraphic" in2="g" operator="atop"/>
          </filter>
        </svg>
        <div className="um-shade" ref={shadeRef} aria-hidden="true">
          <div className="um-goo" style={{ filter: `url(#${gooId})` }}>
            <div className="um-blob" ref={menuBlobRef}/>
            <div className="um-blob" ref={setBlobRef}/>
          </div>
        </div>

        <div className="um-win um-menu" ref={menuRef} id={`um-menu-${uid}`} role="menu" aria-label="Menu do usuário" aria-hidden={!open} onKeyDown={moveFocus}>
          <i className="um-hl" ref={hlRef} aria-hidden="true"/>
          <div className="um-who" data-um-row>
            <p className="um-name">{user.display_name}</p>
            <p className="um-user">@{user.username}</p>
          </div>
          <Link href="/profile" role="menuitem" tabIndex={open ? 0 : -1} className="um-item" data-um-row data-um-item onClick={close}>
            <User/>Meu Perfil
          </Link>
          <button ref={settingsItemRef} type="button" role="menuitem" tabIndex={open ? 0 : -1} className="um-item" data-um-row data-um-item
            aria-expanded={settingsOpen} aria-controls={`um-settings-${uid}`} data-active={settingsOpen || undefined}
            onClick={() => setSettingsOpen((value) => !value)}>
            <Settings/>Configurações<ChevronRight ref={rowChevRef} className="um-item-chev"/>
          </button>
          {admin && (
            <Link href="/admin" role="menuitem" tabIndex={open ? 0 : -1} className="um-item um-item-admin" data-um-row data-um-item onClick={close}>
              <ShieldCheck/>Painel Admin
            </Link>
          )}
          <button type="button" role="menuitem" tabIndex={open ? 0 : -1} className="um-item um-item-danger" data-um-row data-um-item data-danger
            onClick={() => { close(); onLogout(); }}>
            <LogOut/>Sair da conta
          </button>
        </div>

        <div className="um-win um-settings" ref={setRef} id={`um-settings-${uid}`} role="dialog" aria-labelledby="user-settings-title" aria-hidden={!(open && settingsOpen)}
          inert={!(open && settingsOpen)}>
          <SettingsPanel/>
        </div>
      </div>
    </div>
  );
}
