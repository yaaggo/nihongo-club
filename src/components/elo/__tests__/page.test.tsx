import { render,screen,cleanup } from '@testing-library/react';
import { afterEach,describe,expect,it,vi } from 'vitest';
import DashboardPage from '@/app/dashboard/page';

vi.mock('@/lib/auth/get-user',()=>({getCurrentUser:async()=>({id:'student',username:'student',display_name:'Aluno',avatar_url:null})}));
vi.mock('@/components/ui/Navbar',()=>({Navbar:()=>null}));
vi.mock('next/navigation',()=>({useRouter:()=>({refresh:vi.fn()}),redirect:()=>{throw new Error('redirect');}}));
vi.mock('@/lib/content/repository',async()=>{const content=await import('@/lib/content/data');return{getContent:async()=>({...content,MODULES:[...content.MODULES,{id:'katakana-test',stage_id:'katakana',title:'Outro módulo cadastrado',slug:'outro',order_index:1,is_available:false}]})};});
const {personal}=vi.hoisted(()=>({personal:{user_id:'student',username:'student',display_name:'Aluno',avatar_url:null,rank_position:12,fixed_earned:150,review_held:35,fixed_locked:0,records:0,competitive:0,global_bonus:0,base_rp:115,total_rp:115,base_reached_at:'2026-01-01',education:{hiragana:1}}}));
vi.mock('@/lib/reviews/service',()=>({getEloState:async()=>({as_of:'2026-11-04T12:00:00Z',personal,players:12,completed_module_ids:['hiragana-vogais'],owned_records:0,review_successes:0,reviews:[{user_id:'student',module_id:'hiragana-vogais',due_at:'2026-01-01',held_rp:35,final_rp:35,completion_rp:20,full_required:false,interval_hours:24,successes:0,cycle:1,last_passed_at:'2025-12-31'}]})}));
vi.mock('@/lib/ranking/service',()=>({getGlobalRanking:async()=>({personal,entries:[],total:12,page:1})}));
vi.mock('@/lib/journey/service',async()=>{const actual=await vi.importActual<typeof import('@/lib/journey/service')>('@/lib/journey/service');return{...actual,isModuleUnlocked:async()=>true,getCompletedSteps:async()=>new Set(['learn']),getUserJourneySnapshot:async()=>({configs:new Map([['hiragana-vogais',{steps:[{key:'learn'},{key:'summit'}]}]]),completed:new Map([['hiragana-vogais',new Set(['learn'])]])})};});
vi.mock('@/lib/journey/config',async()=>{const {getJourneySteps}=await import('@/lib/journey/steps');return{getPersistedJourneyConfig:async(id:string)=>({steps:getJourneySteps(id)})};});
afterEach(cleanup);
describe('home navigation',()=>{
  it('replaces home records with global position, elo and an inert duels button in that order',async()=>{
    render(await DashboardPage());
    const cards=[...document.querySelectorAll('.dashboard-competition-card')];
    expect(cards.map((c)=>c.querySelector('small')?.textContent)).toEqual(['Classificação global','Seu elo','Duelos']);
    expect(cards[0].getAttribute('href')).toBe('/leaderboard');
    expect(cards[1].getAttribute('href')).toBe('/leaderboard');
    expect((cards[2] as HTMLButtonElement).disabled).toBe(true);
    expect(cards[2].hasAttribute('href')).toBe(false);
    expect(screen.queryByText('Seus recordes')).toBeNull();
    expect(screen.queryByText('Recordes pessoais')).toBeNull();
  });
});
