import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ModuleRanking, type ModuleRankingProps } from '../ModuleRanking';

afterEach(cleanup);
const props: ModuleRankingProps = {
  moduleTitle:'Linha S',stageTitle:'Hiragana',journeyHref:'/journey',title:'Desafio final',playHref:'/play',
  options:[{id:'final',title:'Desafio final',href:'/ranking?exercise=final',timed:false,selected:true}],
  rows:[],currentUserId:'u1',timed:false,page:1,pageHref:'/ranking?exercise=final',reward:60,rewardsEnabled:true,
};
const rows = (count: number) => Array.from({length:count},(_,i) => ({userId:`u${i+1}`,username:`aluno${i+1}`,displayName:`Aluno ${i+1}`,avatarUrl:null,rankPosition:i+1,primaryValue:`${20+i}s`}));
describe('module ranking presentation', () => {
  it('keeps a single valid player visible without presenting an active dispute', () => {
    render(<ModuleRanking {...props} rows={rows(1)}/>);
    expect(screen.getByText('Aluno 1')).toBeDefined();
    expect(screen.getByText('Aguardando adversário')).toBeDefined();
    expect(document.querySelector('nav[aria-label="Rankings do módulo"] a[aria-current="page"]')?.textContent).toContain('Desafio final');
  });
  it('shows ten entries per page and retains the selected exercise in pagination', () => {
    render(<ModuleRanking {...props} rows={rows(12)} currentUserId="u12"/>);
    expect(document.querySelectorAll('tbody tr')).toHaveLength(10);
    expect(screen.getByText('Mínimo de participantes atingido')).toBeDefined();
    expect(screen.getByRole('link',{name:'Próxima'}).getAttribute('href')).toBe('/ranking?exercise=final&page=2');
    expect(screen.getByText('#12')).toBeDefined();
  });
  it('retains disabled-bonus status even when the minimum participant count is reached', () => {
    render(<ModuleRanking {...props} rows={rows(2)} rewardsEnabled={false}/>);
    expect(screen.getByText('Os bônus de recordes ainda não estão ativados.')).toBeDefined();
    expect(screen.queryByText('60 RP')).toBeNull();
  });
});
