import { describe, expect, it } from 'vitest';
import { BOX_DELAYS_MS, DAY_MS, MAX_BOX, emptyStat, nextStat, statFromRow, type WordStat } from '../srs';
import { acceptedAnswers, buildBothRound, buildRound, isFlashAnswerCorrect, pickDirection, priority, reinsertOffset, type FlashWord } from '../deck';

const NOW = Date.parse('2026-11-07T12:00:00Z');
const word = (id: string, extra: Partial<FlashWord> = {}): FlashWord => ({ id, kana: 'いぬ', romaji: 'inu', meaning: 'cachorro', aliases: ['o cachorro', 'cão'], ...extra });
const seeded = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);

describe('repetição espaçada (caixas)', () => {
  it('acertar sobe uma caixa e marca o próximo prazo; errar desce duas', () => {
    const first = nextStat(undefined, true, NOW);
    expect(first).toMatchObject({ seen: 1, correct: 1, wrong: 0, streak: 1, box: 1, lastWrongAt: null });
    expect(Date.parse(first.dueAt!)).toBe(NOW + BOX_DELAYS_MS[1]);
    let stat: WordStat = first;
    for (let i = 0; i < 8; i++) stat = nextStat(stat, true, NOW);
    expect(stat.box).toBe(MAX_BOX);
    expect(Date.parse(stat.dueAt!)).toBe(NOW + 30 * DAY_MS);
    const lapse = nextStat(stat, false, NOW);
    expect(lapse).toMatchObject({ box: MAX_BOX - 2, streak: 0, wrong: 1 });
    expect(lapse.lastWrongAt).toBe(new Date(NOW).toISOString());
  });
  it('errar uma palavra nova a mantém na caixa 0, para rever em 10 minutos', () => {
    const stat = nextStat(undefined, false, NOW);
    expect(stat).toMatchObject({ box: 0, seen: 1, correct: 0, wrong: 1 });
    expect(Date.parse(stat.dueAt!) - NOW).toBe(10 * 60_000);
  });
  it('lê a linha do banco com segurança', () => {
    expect(statFromRow({ seen: 3, correct: 2, wrong: 1, streak: 1, box: 9, due_at: '2026-11-08T00:00:00Z', last_seen_at: null, last_wrong_at: null })).toMatchObject({ seen: 3, box: MAX_BOX, dueAt: '2026-11-08T00:00:00Z', lastSeenAt: null });
    expect(statFromRow({})).toEqual(emptyStat());
  });
});

describe('conferência das respostas', () => {
  it('japonês → português aceita o significado e os sinônimos, sem acento nem maiúsculas', () => {
    for (const ok of ['cachorro', 'Cachorro', 'o cachorro', 'CAO', 'cão', ' cachorro ']) expect(isFlashAnswerCorrect(word('a'), 'jp-pt', ok), ok).toBe(true);
    for (const no of ['gato', '', 'inu']) expect(isFlashAnswerCorrect(word('a'), 'jp-pt', no), no).toBe(false);
  });
  it('português → romaji aceita o romaji (e as variações sya/tya), sem maiúsculas nem espaços sobrando', () => {
    expect(isFlashAnswerCorrect(word('a'), 'pt-ro', 'INU')).toBe(true);
    expect(isFlashAnswerCorrect(word('a'), 'pt-ro', 'cachorro')).toBe(false);
    const shu = word('b', { kana: 'しゅみ', romaji: 'shumi', meaning: 'passatempo', aliases: [] });
    expect(acceptedAnswers(shu, 'pt-ro')).toEqual(expect.arrayContaining(['shumi', 'syumi']));
    expect(isFlashAnswerCorrect(shu, 'pt-ro', 'syumi')).toBe(true);
  });
  it('o modo "os dois" alterna entre as direções e os outros ficam fixos', () => {
    const rng = seeded(7), seen = new Set(Array.from({ length: 40 }, () => pickDirection('both', rng)));
    expect(seen).toEqual(new Set(['jp-pt', 'pt-ro']));
    expect(pickDirection('jp-pt')).toBe('jp-pt');
    expect(pickDirection('pt-ro')).toBe('pt-ro');
  });
});

describe('prioridade e montagem das rodadas', () => {
  const stat = (extra: Partial<WordStat>): WordStat => ({ ...emptyStat(), ...extra });
  it('palavras com mais erros, vencidas ou paradas pesam mais; as dominadas e em dia pesam menos, nunca zero', () => {
    const fresh = new Date(NOW - 60_000).toISOString(), future = new Date(NOW + 20 * DAY_MS).toISOString(), past = new Date(NOW - 3 * DAY_MS).toISOString();
    const mastered = stat({ seen: 10, correct: 10, streak: 10, box: 5, dueAt: future, lastSeenAt: fresh });
    const struggling = stat({ seen: 10, correct: 3, wrong: 7, box: 0, dueAt: past, lastSeenAt: past, lastWrongAt: fresh });
    const neglected = stat({ seen: 2, correct: 2, box: 1, dueAt: past, lastSeenAt: new Date(NOW - 30 * DAY_MS).toISOString() });
    expect(priority(struggling, NOW)).toBeGreaterThan(priority(neglected, NOW));
    expect(priority(neglected, NOW)).toBeGreaterThan(priority(mastered, NOW));
    expect(priority(mastered, NOW)).toBeGreaterThanOrEqual(0.25);
    expect(priority(undefined, NOW)).toBe(4);              // nunca praticada
  });
  it('toda rodada tem TODAS as palavras, cada uma uma vez', () => {
    const words = Array.from({ length: 40 }, (_, i) => word(`w${i}`));
    for (let seed = 1; seed <= 25; seed++) {
      const round = buildRound(words, {}, NOW, seeded(seed));
      expect(round).toHaveLength(40);
      expect(new Set(round.map((w) => w.id)).size).toBe(40);
    }
  });
  it('a ordem muda de rodada para rodada (aleatória)', () => {
    const words = Array.from({ length: 20 }, (_, i) => word(`w${i}`));
    const orders = new Set(Array.from({ length: 12 }, (_, seed) => buildRound(words, {}, NOW, seeded(seed + 3)).map((w) => w.id).join()));
    expect(orders.size).toBeGreaterThan(8);
  });
  it('as palavras que você mais erra tendem a vir antes, e as dominadas depois', () => {
    const words = Array.from({ length: 30 }, (_, i) => word(`w${i}`));
    const stats: Record<string, WordStat> = {};
    const future = new Date(NOW + 20 * DAY_MS).toISOString(), recent = new Date(NOW - 60_000).toISOString();
    words.forEach((w, i) => { stats[w.id] = i < 5 ? stat({ seen: 10, correct: 2, wrong: 8, box: 0, dueAt: new Date(NOW - DAY_MS).toISOString(), lastSeenAt: recent, lastWrongAt: recent }) : stat({ seen: 10, correct: 10, streak: 10, box: 5, dueAt: future, lastSeenAt: recent }); });
    let hardPositions = 0, easyPositions = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const round = buildRound(words, stats, NOW, seeded(seed)).map((w) => Number(w.id.slice(1)));
      round.forEach((n, position) => { if (n < 5) hardPositions += position; else easyPositions += position; });
    }
    expect(hardPositions / (200 * 5)).toBeLessThan(easyPositions / (200 * 25) - 5);     // posição média claramente mais cedo
  });
  it('não começa a rodada com a última palavra da rodada anterior, quando há outra', () => {
    const words = ['a', 'b', 'c'].map((id) => word(id));
    for (let seed = 1; seed <= 60; seed++) expect(buildRound(words, {}, NOW, seeded(seed), 'a')[0].id).not.toBe('a');
    expect(buildRound([word('solo')], {}, NOW, seeded(1), 'solo').map((w) => w.id)).toEqual(['solo']);
    expect(buildRound([], {}, NOW)).toEqual([]);
  });
  it('a palavra errada volta de 3 a 5 cartas depois, ou no fim se faltam poucas', () => {
    const offsets = new Set(Array.from({ length: 60 }, (_, seed) => reinsertOffset(20, (() => { const draw = seeded(seed * 977 + 1); draw(); draw(); return draw; })())));
    expect([...offsets].sort()).toEqual([3, 4, 5]);
    expect(reinsertOffset(2)).toBe(2);
    expect(reinsertOffset(0)).toBe(0);
  });
});

describe('palavras mais recentes pesam mais', () => {
  it('as últimas aprendidas vêm antes, em média, sem virar ordem fixa', () => {
    const words = Array.from({ length: 30 }, (_, i) => ({ ...word(`w${i}`), recency: i / 29 }));
    let newest = 0, oldest = 0; const firsts = new Set<string>();
    for (let seed = 1; seed <= 300; seed++) {
      const round = buildRound(words, {}, NOW, seeded(seed)).map((w) => Number(w.id.slice(1)));
      const mean = (items: number[]) => items.reduce((a, b) => a + b, 0) / items.length;
      newest += mean(round.map((id, pos) => id >= 20 ? pos : -1).filter((p) => p >= 0));
      oldest += mean(round.map((id, pos) => id < 10 ? pos : -1).filter((p) => p >= 0));
      firsts.add(String(round[0]));
    }
    expect(newest).toBeLessThan(oldest);          // posição média menor = aparece antes
    expect(firsts.size).toBeGreaterThan(10);      // continua aleatório
  });
  it('sem recency a ordem não é enviesada nem alfabética', () => {
    const words = Array.from({ length: 30 }, (_, i) => word(`w${i}`));
    const same = Array.from({ length: 40 }, (_, seed) => buildRound(words, {}, NOW, seeded(seed + 1)).map((w) => w.id)).filter((ids) => ids.join() === words.map((w) => w.id).join());
    expect(same).toHaveLength(0);
  });
});

describe('buildBothRound: duas passagens intercaladas', () => {
  const words = Array.from({ length: 12 }, (_, i) => ({ ...word(`w${i}`), recency: i / 11 }));
  it('tem 2 cartas por palavra: uma em cada direção, alternando um sim um não', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const round = buildBothRound(words, {}, NOW, seeded(seed));
      expect(round).toHaveLength(24);
      round.forEach((card, index) => expect(card.dir).toBe(index % 2 === 0 ? round[0].dir : round[1].dir));
      expect(round[0].dir).not.toBe(round[1].dir);
      for (const dir of ['jp-pt', 'pt-ro'] as const) {
        const ids = round.filter((card) => card.dir === dir).map((card) => card.word.id);
        expect(new Set(ids).size).toBe(12);   // todas as palavras, uma vez em cada direção
      }
    }
  });
  it('a mesma palavra nunca vem em cartas coladas, e a sequência varia (aleatória)', () => {
    const seen = new Set<string>(); const starts = new Set<string>();
    for (let seed = 1; seed <= 80; seed++) {
      const round = buildBothRound(words, {}, NOW, seeded(seed * 100003));
      for (let i = 1; i < round.length; i++) expect(round[i].word.id).not.toBe(round[i - 1].word.id);
      seen.add(round.map((card) => card.word.id + card.dir).join()); starts.add(round[0].dir);
    }
    expect(seen.size).toBeGreaterThan(70);
    expect(starts.size).toBe(2);
  });
  it('respeita a palavra a evitar na primeira carta', () => {
    for (let seed = 1; seed <= 60; seed++) expect(buildBothRound(words, {}, NOW, seeded(seed), 'w3')[0].word.id).not.toBe('w3');
  });
});
