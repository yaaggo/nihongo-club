/**
 * Motor de molas do teclado de kana: porte do `motion.js` das referências Goo menu e Morph tooltip
 * (designbookmark.com/motion-src/shared). A física é a mesma: integração semi-implícita da mola
 * `a = -k (x - alvo) - c v`, quatro subpassos por quadro, passo máximo de 1/30 s.
 */
export interface Spring {
  x: number;
  v: number;
  t: number;
  k: number;
  c: number;
}

export type SpringPreset = readonly [stiffness: number, damping: number];

/** Valores idênticos aos de `shared/tokens.css` das referências (rigidez, amortecimento). */
export const SPRINGS = {
  /** Algo preso ao ponteiro: sem overshoot, sem atraso. */
  follow: [900, 50],
  /** Borda da seleção que vai na frente do movimento. */
  lead: [620, 36],
  /** Borda que fica para trás: é ela que cria o esticão. */
  trail: [190, 19],
  /** Pop de ícone ao escolher. */
  pop: [520, 16],
  /** Opacidade e pequenos deslizes. */
  fade: [420, 32],
  /**
   * Bolhas saindo da tecla. A referência usa 230/15 (token --goo-out); aqui é mais dura (520/26) porque há questões de
   * velocidade: o leque assenta em ~0,36 s em vez de ~0,6 s e ainda tem um leve balanço de gota.
   */
  gooOut: [520, 26],
  /** Bolhas voltando (--goo-in). */
  gooIn: [520, 34],
  /** Cauda do tooltip. */
  tail: [300, 22],
  /** Pousar num valor ao soltar: um pequeno overshoot (--spring-settle). */
  settle: [280, 22],
  /** Movimentos grandes: painéis e janelas (--spring-soft). */
  soft: [260, 24],
  /** Spring dropdown: altura do menu caindo (dropdown.js, `H`). */
  dropHeight: [300, 23],
  /** Spring dropdown: opacidade do menu (`O`). */
  dropFade: [400, 34],
  /** Spring dropdown: giro da setinha (`C`). */
  chevron: [300, 18],
  /** Spring dropdown: cada linha caindo no lugar (`opts[].s`). */
  dropRow: [300, 24],
  /** Spring dropdown: borda que fica para trás no destaque do hover (dropdown.js usa 200/20). */
  dropTrail: [200, 20],
  /** Jelly slider: bolinha presa ao dedo (--slider-follow). */
  sliderFollow: [900, 50],
  /** Jelly slider: gota do valor subindo (--slider-bubble). */
  sliderBubble: [420, 22],
  /** Jelly slider: volta depois de puxar além da ponta (--slider-release). */
  sliderRelease: [300, 14],
  /** Jelly slider: deslize pelo teclado (--slider-glide). */
  sliderGlide: [420, 34],
  /** Jelly slider: gota que se inclina atrás da bolinha (slider.js, `DX`). */
  sliderLean: [260, 18],
  /** Jelly slider: bolinha crescendo no hover e ao apertar (slider.js, `PS`). */
  sliderPress: [520, 16],
} as const satisfies Record<string, SpringPreset>;

/** Outros números do Goo menu / Morph tooltip. */
export const GOO = {
  /** ms entre uma bolha e a próxima (a referência usa 45, --goo-stagger; mais curto pelo mesmo motivo do gooOut). */
  staggerMs: 18,
  /** Desfoque do filtro goo (--goo-blur): quanto maior, mais longe as bolhas se fundem. */
  blur: 10,
} as const;

const reduceMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export function S(x: number, k: number = 400, c: number = 30): Spring {
  const spring = { x, v: 0, t: x, k, c };
  tune(spring, k, c);
  return spring;
}

/** Ajusta rigidez e amortecimento; com "reduzir movimento" a mola vira criticamente amortecida (sem balanço). */
export function tune(spring: Spring, k: number, c: number) {
  spring.k = k;
  spring.c = reduceMotion() ? 2 * Math.sqrt(k) : c;
}

export const tunePreset = (spring: Spring, preset: SpringPreset) => tune(spring, preset[0], preset[1]);

export function step(spring: Spring, dt: number) {
  const a = -spring.k * (spring.x - spring.t) - spring.c * spring.v;
  spring.v += a * dt;
  spring.x += spring.v * dt;
}

export const atRest = (spring: Spring) => Math.abs(spring.x - spring.t) < 0.02 && Math.abs(spring.v) < 0.02;

export interface Timer {
  t: number;
  fn: () => void;
}

/**
 * Laço de animação que dorme quando tudo está parado (o teclado fica na tela o exercício inteiro).
 * `frame` avança as molas; `render` escreve no DOM; `busy` diz se ainda há movimento.
 */
export function createEngine(hooks: {
  frame: (dt: number) => void;
  render: () => void;
  busy: () => boolean;
  /** Chamado ao dormir: encaixa as molas nos alvos antes do último desenho. */
  settle: () => void;
}) {
  const timers: Timer[] = [];
  let raf = 0;
  let last = 0;
  let running = false;

  const loop = (now: number) => {
    const dt = Math.min((now - last) / 1000, 1 / 30);
    last = now;
    for (let i = timers.length - 1; i >= 0; i--) {
      if ((timers[i].t -= dt) <= 0) timers.splice(i, 1)[0].fn();
    }
    const sub = 4;
    for (let k = 0; k < sub; k++) hooks.frame(dt / sub);
    hooks.render();
    if (hooks.busy() || timers.length > 0) {
      raf = requestAnimationFrame(loop);
    } else {
      running = false;
      hooks.settle();
      hooks.render();
    }
  };

  return {
    wake() {
      if (running) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(loop);
    },
    after(sec: number, fn: () => void): Timer {
      const timer = { t: sec, fn };
      timers.push(timer);
      this.wake();
      return timer;
    },
    cancel(timer: Timer | null) {
      if (!timer) return;
      const i = timers.indexOf(timer);
      if (i > -1) timers.splice(i, 1);
    },
    stop() {
      cancelAnimationFrame(raf);
      running = false;
      timers.length = 0;
    },
  };
}
