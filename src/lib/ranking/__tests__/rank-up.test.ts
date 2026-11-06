// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

let totalRp = 0;
vi.mock('../service', () => ({ getGlobalRanking: async () => ({ entries: [], total: 0, page: 1, personal: { total_rp: totalRp, education: {} } }) }));
import { acknowledgeRankChange, pendingRankChange } from '../rank-up';

let user = 0;
beforeEach(() => { user++; totalRp = 0; });
const id = () => `rank-user-${user}`;

describe('mudança de elo pendente', () => {
  it('na primeira consulta só registra o ponto de partida, sem comemorar', async () => {
    totalRp = 650;                                   // Prata I já na primeira vez (conta antiga)
    expect(await pendingRankChange(id())).toBeNull();
    expect(await pendingRankChange(id())).toBeNull();
  });
  it('mostra a subida quando o elo sobe e para depois de confirmada', async () => {
    expect(await pendingRankChange(id())).toBeNull();    // Bronze I
    totalRp = 250;                                       // Bronze II
    expect(await pendingRankChange(id())).toEqual({ from: 0, to: 1 });
    expect(await pendingRankChange(id())).toEqual({ from: 0, to: 1 });   // continua pendente até a pessoa ver
    await acknowledgeRankChange(id(), 1);
    expect(await pendingRankChange(id())).toBeNull();
  });
  it('pulos de vários elos viram uma só pendência com todo o trajeto', async () => {
    await pendingRankChange(id());
    totalRp = 1250;                                      // Ouro I (índice 6)
    expect(await pendingRankChange(id())).toEqual({ from: 0, to: 6 });
  });
  it('descer de elo também é uma mudança pendente (to < from), mostrada uma vez', async () => {
    await pendingRankChange(id());
    totalRp = 650; await acknowledgeRankChange(id(), 3);  // Prata I
    totalRp = 250;                                        // RP suspenso numa revisão: voltou ao Bronze II
    expect(await pendingRankChange(id())).toEqual({ from: 3, to: 1 });
    await acknowledgeRankChange(id(), 1);
    expect(await pendingRankChange(id())).toBeNull();
  });
  it('recuperar o elo perdido volta a comemorar a subida', async () => {
    await pendingRankChange(id());
    totalRp = 650; await acknowledgeRankChange(id(), 3);
    totalRp = 250; await acknowledgeRankChange(id(), 1);
    totalRp = 650;
    expect(await pendingRankChange(id())).toEqual({ from: 1, to: 3 });
  });
  it('um pedido forjado nunca passa do elo atual nem pula uma mudança futura', async () => {
    await pendingRankChange(id());
    totalRp = 250;
    await acknowledgeRankChange(id(), 99);               // limitado ao elo atual (índice 1)
    totalRp = 650;                                       // Prata I (índice 3)
    expect(await pendingRankChange(id())).toEqual({ from: 1, to: 3 });
    await acknowledgeRankChange(id(), -5);               // não anda para longe do elo atual
    expect(await pendingRankChange(id())).toEqual({ from: 1, to: 3 });
  });
  it('ignora valores inválidos na confirmação', async () => {
    await pendingRankChange(id());
    totalRp = 250;
    for (const bad of [NaN, 'x', null, undefined]) await acknowledgeRankChange(id(), bad);
    expect(await pendingRankChange(id())).toEqual({ from: 0, to: 1 });
  });
});
