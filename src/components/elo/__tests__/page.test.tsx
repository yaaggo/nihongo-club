import { render,screen,cleanup } from '@testing-library/react';
import { afterEach,describe,expect,it,vi } from 'vitest';
import EloPage from '@/app/elo/page';
import DashboardPage from '@/app/dashboard/page';
import { MODULES } from '@/lib/content/data';

vi.mock('@/lib/auth/get-user',()=>({getCurrentUser:async()=>({id:'student',username:'student',display_name:'Aluno',avatar_url:null})}));
vi.mock('@/components/ui/Navbar',()=>({Navbar:()=>null}));
vi.mock('next/navigation',()=>({useRouter:()=>({refresh:vi.fn()}),redirect:()=>{throw new Error('redirect');}}));
vi.mock('@/lib/content/repository',async()=>{const content=await import('@/lib/content/data');return{getContent:async()=>({...content,MODULES:[...content.MODULES,{id:'katakana-test',stage_id:'katakana',title:'Outro módulo cadastrado',slug:'outro',order_index:1,is_available:false}]})};});
const {personal}=vi.hoisted(()=>({personal:{user_id:'student',username:'student',display_name:'Aluno',avatar_url:null,rank_position:12,fixed_earned:150,review_held:35,fixed_locked:0,records:0,competitive:0,global_bonus:0,base_rp:115,total_rp:115,base_reached_at:'2026-01-01',education:{hiragana:1}}}));
vi.mock('@/lib/reviews/service',()=>({getEloState:async()=>({as_of:'2026-11-04T12:00:00Z',personal,players:12,completed_module_ids:['hiragana-vogais'],owned_records:0,review_successes:0,reviews:[{user_id:'student',module_id:'hiragana-vogais',due_at:'2026-01-01',held_rp:35,final_rp:35,completion_rp:20,full_required:false,interval_hours:24,successes:0,cycle:1,last_passed_at:'2025-12-31'}]})}));
vi.mock('@/lib/ranking/service',()=>({getGlobalRanking:async()=>({personal,entries:[],total:12,page:1})}));
vi.mock('@/lib/journey/service',()=>({isModuleUnlocked:async()=>true,getCompletedSteps:async()=>new Set(['learn'])}));
vi.mock('@/lib/journey/config',async()=>{const {getJourneySteps}=await import('@/lib/journey/steps');return{getPersistedJourneyConfig:async(id:string)=>({steps:getJourneySteps(id)})};});
afterEach(cleanup);
describe('elo and home navigation',()=>{
  it('counts every created module across stages, even unavailable ones, and shows active/suspended RP',async()=>{
    render(await EloPage());
    const modulesCard=screen.getByText('Módulos concluídos').closest('.elo-stat')!;
    expect(modulesCard.textContent).toContain(`1 / ${MODULES.length+1}`);
    expect(screen.getByText('Hiyoko-han I')).toBeDefined();
    expect(screen.getByText('35 RP suspensos até a aprovação')).toBeDefined();
    expect(screen.getByRole('link',{name:'Revisar'}).getAttribute('href')).toBe('/elo/review/hiragana-vogais');
    expect(screen.getByText('Suspenso por revisões').textContent).toContain('35 RP');
    expect(document.body.textContent).not.toMatch(/Bronze|Prata|Ouro|Platina|Diamante|Mestre/);
  });
  it('replaces home records with global position, elo and an inert duels button in that order',async()=>{
    render(await DashboardPage());
    const cards=[...document.querySelectorAll('.dashboard-competition-card')];
    expect(cards.map((c)=>c.querySelector('small')?.textContent)).toEqual(['Classificação global','Seu elo','Duelos']);
    expect(cards[0].getAttribute('href')).toBe('/leaderboard');
    expect(cards[1].getAttribute('href')).toBe('/elo');
    expect((cards[2] as HTMLButtonElement).disabled).toBe(true);
    expect(cards[2].hasAttribute('href')).toBe(false);
    expect(screen.queryByText('Seus recordes')).toBeNull();
    expect(screen.queryByText('Recordes pessoais')).toBeNull();
  });
});
