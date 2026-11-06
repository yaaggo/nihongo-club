import { describe, expect, it } from 'vitest';
import { RANK_DOWN_TIMELINE, RANK_UP_TIMELINE } from '@/lib/ranking/timeline';
import { rankDownScore, rankUpScore, scoreLength, type Score } from '../rank-scores';

const sec = (ms: number) => ms / 1000;
const near = (score: Score, time: number, tolerance = 0.06) => score.filter((event) => Math.abs(event.t - time) <= tolerance);
/** Energia aproximada (soma dos volumes) dos ataques que começam numa janela de 150 ms. */
const energy = (score: Score, from: number) => score.filter((event) => event.t >= from && event.t < from + 0.15).reduce((sum, event) => sum + event.gain, 0);
const windows = (score: Score) => Array.from({ length: Math.ceil(scoreLength(score) / 0.05) }, (_, i) => ({ t: i * 0.05, e: energy(score, i * 0.05) }));

describe('música da subida acompanha a animação', () => {
  const T = RANK_UP_TIMELINE, score = rankUpScore();
  it('o golpe (pancada, brilho e acorde de cinco cordas) cai exatamente no instante em que o emblema troca', () => {
    const hit = near(score, sec(T.burst), 0.001);
    expect(hit.map((e) => e.voice)).toEqual(expect.arrayContaining(['thump', 'noise', 'koto', 'bell']));
    expect(hit.filter((e) => e.voice === 'koto').length).toBeGreaterThanOrEqual(1);
    expect(score.filter((e) => e.voice === 'koto' && e.t >= sec(T.burst) - 0.001 && e.t <= sec(T.burst) + 0.14).length).toBe(5);
  });
  it('o ponto mais forte da música é o clímax e nada parecido acontece antes dele', () => {
    const peak = windows(score).reduce((best, w) => (w.e > best.e ? w : best));
    expect(peak.t).toBeLessThanOrEqual(sec(T.burst) + 1e-9);                  // a janela mais forte contém o instante do golpe
    expect(peak.t + 0.15).toBeGreaterThan(sec(T.burst));
    const before = windows(score).filter((w) => w.t < sec(T.burst) - 0.2).reduce((max, w) => Math.max(max, w.e), 0);
    expect(peak.e).toBeGreaterThan(before * 1.8);
  });
  it('a tensão começa quando a carga começa e as notas aceleram e sobem até o golpe', () => {
    const riser = score.find((e) => e.voice === 'riser')!;
    expect(riser.t).toBeCloseTo(sec(T.charge), 5);
    expect(riser.t + riser.len).toBeCloseTo(sec(T.burst), 5);
    const run = score.filter((e) => e.voice === 'koto' && e.t >= sec(T.charge) && e.t < sec(T.burst));
    expect(run.length).toBeGreaterThanOrEqual(8);
    const gaps = run.slice(1).map((e, i) => e.t - run[i].t);
    expect(gaps.at(-1)!).toBeLessThan(gaps[0]);                       // acelera
    expect(run.at(-1)!.freq!).toBeGreaterThan(run[0].freq!);          // sobe
    expect(sec(T.burst) - run.at(-1)!.t).toBeLessThan(0.15);          // a última nota "empurra" para o golpe
  });
  it('antes da carga a música é calma (poucas notas, baixas) e a resolução vem junto do assentamento', () => {
    const calm = score.filter((e) => e.t < sec(T.charge) && e.voice !== 'pad');
    expect(calm.length).toBeLessThanOrEqual(2);
    expect(Math.max(...calm.map((e) => e.gain))).toBeLessThan(0.25);
    expect(near(score, sec(T.settled), 0.001).some((e) => e.voice === 'bell')).toBe(true);
  });
});

describe('música da descida acompanha a animação', () => {
  const T = RANK_DOWN_TIMELINE, score = rankDownScore();
  it('a quebra (impacto grave, vidro e notas despencando) cai exatamente no instante em que o emblema quebra', () => {
    const hit = near(score, sec(T.burst), 0.001);
    expect(hit.map((e) => e.voice)).toEqual(expect.arrayContaining(['thump', 'noise', 'koto']));
    const fall = score.filter((e) => e.voice === 'koto' && e.t >= sec(T.burst) && e.t < sec(T.burst) + 0.6);
    expect(fall.length).toBe(6);
    expect(fall.at(-1)!.freq!).toBeLessThan(fall[0].freq!);           // despencam
  });
  it('é o ponto mais forte da música', () => {
    const peak = windows(score).reduce((best, w) => (w.e > best.e ? w : best));
    expect(peak.t).toBeLessThanOrEqual(sec(T.burst) + 1e-9);
    expect(peak.t + 0.15).toBeGreaterThan(sec(T.burst));
  });
  it('a tensão cresce durante a carga (varredura descendente e batidas de coração) e acaba na quebra', () => {
    const riser = score.find((e) => e.voice === 'riser')!;
    expect(riser.t).toBeCloseTo(sec(T.charge), 5);
    expect(riser.to!).toBeLessThan(riser.freq!);
    expect(riser.t + riser.len).toBeCloseTo(sec(T.burst), 5);
    const beats = score.filter((e) => e.voice === 'thump' && e.t >= sec(T.charge) && e.t < sec(T.burst));
    expect(beats.length).toBe(4);
    const gaps = beats.slice(1).map((e, i) => e.t - beats[i].t);
    expect(gaps[gaps.length - 1]).toBeLessThan(gaps[0]);              // batidas cada vez mais próximas
  });
  it('a melodia triste de flauta vem depois da quebra, descendo, e fecha com o sino grave em settled', () => {
    const flute = score.filter((e) => e.voice === 'flute');
    expect(flute.length).toBeGreaterThanOrEqual(4);
    expect(Math.min(...flute.map((e) => e.t))).toBeGreaterThan(sec(T.burst));
    expect(flute.at(-1)!.freq!).toBeLessThan(flute[0].freq!);
    expect(near(score, sec(T.settled), 0.001).some((e) => e.voice === 'bell' && e.freq! < 400)).toBe(true);
  });
});

describe('partituras', () => {
  it('ficam dentro de uma duração razoável e só usam volumes e tempos válidos', () => {
    for (const score of [rankUpScore(), rankDownScore()]) {
      expect(scoreLength(score)).toBeLessThan(9);
      for (const event of score) { expect(event.t).toBeGreaterThanOrEqual(0); expect(event.len).toBeGreaterThan(0); expect(event.gain).toBeGreaterThan(0); expect(event.gain).toBeLessThanOrEqual(0.7); }
    }
  });
  it('seguem a linha do tempo recebida (mudar a animação muda a música junto)', () => {
    const slower = rankUpScore({ ...RANK_UP_TIMELINE, burst: RANK_UP_TIMELINE.burst + 400, settled: RANK_UP_TIMELINE.settled + 400 });
    expect(near(slower, sec(RANK_UP_TIMELINE.burst + 400), 0.001).some((e) => e.voice === 'thump')).toBe(true);
  });
});
