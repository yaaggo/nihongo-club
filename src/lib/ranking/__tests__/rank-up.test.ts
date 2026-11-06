// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

let totalRp = 0;
vi.mock('../service', () => ({ getGlobalRanking: async () => ({ entries: [], total: 0, page: 1, personal: { total_rp: totalRp, education: {} } }) }));
import { acknowledgeRankUp, pendingRankUp } from '../rank-up';

let user = 0;
beforeEach(() => { user++; totalRp = 0; });
const id = () => `rank-user-${user}`;

describe('subida de elo pendente', () => {
  it('na primeira consulta só registra o ponto de partida, sem comemorar', async () => {
    totalRp = 650;                                   // Prata I já na primeira vez (conta antiga)
    expect(await pendingRankUp(id())).toBeNull();
    expect(await pendingRankUp(id())).toBeNull();
  });
  it('comemora quando o elo sobe e para depois de confirmado', async () => {
    expect(await pendingRankUp(id())).toBeNull();    // Bronze I
    totalRp = 250;                                   // Bronze II
    expect(await pendingRankUp(id())).toEqual({ from: 0, to: 1 });
    expect(await pendingRankUp(id())).toEqual({ from: 0, to: 1 });   // continua pendente até a pessoa ver
    await acknowledgeRankUp(id(), 1);
    expect(await pendingRankUp(id())).toBeNull();
  });
  it('pulos de vários elos viram uma só pendência com todo o trajeto', async () => {
    await pendingRankUp(id());
    totalRp = 1250;                                  // Ouro I (índice 6)
    expect(await pendingRankUp(id())).toEqual({ from: 0, to: 6 });
  });
  it('um pedido forjado não consome subidas futuras', async () => {
    await pendingRankUp(id());
    totalRp = 250;
    await acknowledgeRankUp(id(), 99);               // limitado ao elo atual (índice 1)
    totalRp = 650;                                   // Prata I (índice 3)
    expect(await pendingRankUp(id())).toEqual({ from: 1, to: 3 });
  });
  it('perder e recuperar um elo não comemora de novo; só um novo recorde comemora', async () => {
    await pendingRankUp(id());
    totalRp = 650; await acknowledgeRankUp(id(), 3);
    totalRp = 250;                                   // caiu por uma revisão
    expect(await pendingRankUp(id())).toBeNull();
    totalRp = 650;                                   // voltou
    expect(await pendingRankUp(id())).toBeNull();
    totalRp = 850;                                   // Prata II: recorde novo
    expect(await pendingRankUp(id())).toEqual({ from: 3, to: 4 });
  });
  it('ignora valores inválidos na confirmação', async () => {
    await pendingRankUp(id());
    totalRp = 250;
    for (const bad of [NaN, -3, 'x', null, undefined]) await acknowledgeRankUp(id(), bad);
    expect(await pendingRankUp(id())).toEqual({ from: 0, to: 1 });
  });
});
