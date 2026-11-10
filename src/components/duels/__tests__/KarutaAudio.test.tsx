import {act,cleanup,fireEvent,render,screen} from '@testing-library/react';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {KarutaArena} from '../karuta/KarutaArena';
import {prepareJapaneseText} from '@/lib/audio/speech';
import type {DuelSnapshot,PublicKaruta} from '@/lib/duels/types';
vi.mock('next/navigation',()=>({useRouter:()=>({push:vi.fn()})}));
vi.mock('@/lib/audio/sfx',()=>({playSfx:vi.fn()}));
vi.mock('@/lib/audio/speech',()=>({prepareJapaneseText:vi.fn(),preloadJapaneseText:vi.fn(),playJapaneseText:()=>true}));
const game:PublicKaruta={id:'match',mode:'karuta',createdAt:0,phase:'preparing',me:0,players:[0,1].map(id=>({id:String(id),name:'Aluno',avatar:null,ready:false,connected:true,cards:0,wrong:0,frozenUntil:0})),cards:[{id:'card',text:'あ',owner:null,resolvedAt:null}],turn:0,totalCards:1,readAt:0,deadlineAt:0,reading:null,result:null,misses:[],janken:null};
const data:DuelSnapshot={serverNow:0,version:1,local:true,queueSince:null,match:null,karuta:game,controller:true};
beforeEach(()=>{vi.useFakeTimers();vi.mocked(prepareJapaneseText).mockResolvedValue(undefined);});
afterEach(()=>{cleanup();vi.useRealTimers();vi.restoreAllMocks();});
describe('Karuta audio readiness',()=>{
  it('does not send ready before hearing and explicitly confirming the sample',async()=>{
    const send=vi.fn().mockResolvedValue(data);
    await act(async()=>{render(<KarutaArena data={data} game={game} now={0} tab="tab" send={send} serverNow={()=>0} error=""/>);});
    await act(async()=>{vi.advanceTimersByTime(1000);});expect(send).not.toHaveBeenCalled();
    const ready=screen.getByRole('button',{name:'Ouvi. Estou pronto'}) as HTMLButtonElement;expect(ready.disabled).toBe(true);
    fireEvent.click(screen.getByRole('button',{name:'Testar áudio'}));fireEvent.click(ready);
    await act(async()=>{vi.advanceTimersByTime(400);});expect(send).toHaveBeenCalledWith({action:'ready',tab:'tab',matchId:'match'});
  });
  it('keeps the player unready and offers retry when pronunciation cannot load',async()=>{
    vi.mocked(prepareJapaneseText).mockRejectedValue(new Error('Áudio indisponível.'));
    const send=vi.fn().mockResolvedValue(data);
    await act(async()=>{render(<KarutaArena data={data} game={game} now={0} tab="tab" send={send} serverNow={()=>0} error=""/>);});
    expect(screen.getByRole('alert').textContent).toContain('Áudio indisponível');
    expect(screen.getByRole('button',{name:'Tentar carregar novamente'})).toBeDefined();expect(send).not.toHaveBeenCalled();
  });
});
