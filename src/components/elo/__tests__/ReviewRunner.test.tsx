import { cleanup,fireEvent,render,screen,waitFor } from '@testing-library/react';
import { afterEach,describe,expect,it,vi } from 'vitest';
import { ReviewRunner } from '../ReviewRunner';
import { playSfx } from '@/lib/audio/sfx';
vi.mock('@/lib/audio/sfx',()=>({playSfx:vi.fn()}));
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
describe('review test flow',()=>{
  it('submits answers only, then switches a failed short test to full recovery and shows the restored RP',async()=>{
    let starts=0,finishes=0;
    const questions=Array.from({length:3},(_,i)=>({id:`q${i}`,format:'choice',prompt:`Pergunta ${i+1}`,options:['a','i'],type:'char_to_romaji'}));
    const fetchMock=vi.fn(async(url:string,_options?:RequestInit)=>{
      if(_options?.method!=='POST')throw new Error('Expected POST');
      if(url.endsWith('/start')){starts++;return{ok:true,json:async()=>({attemptId:`attempt-${starts}`,mode:starts===1?'short':'full',questions})};}
      finishes++;return{ok:true,json:async()=>({mode:finishes===1?'short':'full',passed:finishes>1,correct_answers:finishes===1?1:3,total:3,restored_rp:finishes===1?0:55})};
    });
    vi.stubGlobal('fetch',fetchMock);
    render(<ReviewRunner moduleId="hiragana-vogais" title="Vogais"/>);
    fireEvent.click(await screen.findByRole('button',{name:/Começar revisão/}));
    for(let i=0;i<3;i++){ await screen.findByText(`Pergunta ${i+1}`); fireEvent.click(screen.getByRole('button',{name:/^a$/})); }
    await screen.findByText('Vamos reforçar esse conteúdo.');
    const call=fetchMock.mock.calls.find(([url])=>url==='/api/reviews/finish');
    expect(call).toBeDefined();
    const sent=JSON.parse(String(call?.[1]?.body));
    expect(Object.keys(sent).sort()).toEqual(['answers','attemptId']);
    expect(sent.answers).toHaveLength(3);
    expect(screen.getByText(/55 RP/)).toBeDefined();
    fireEvent.click(screen.getByRole('button',{name:'Fazer teste completo'}));
    await waitFor(()=>expect(starts).toBe(2));
    fireEvent.click(await screen.findByRole('button',{name:/Começar revisão/}));
    for(let i=0;i<3;i++){ await screen.findByText(`Pergunta ${i+1}`); fireEvent.click(screen.getByRole('button',{name:/^a$/})); }
    await screen.findByText('Conteúdo em dia!');
    expect(screen.getByText(/55 RP recuperados/)).toBeDefined();
    expect(screen.getAllByRole('link',{name:'Voltar aos módulos'}).every((link)=>link.getAttribute('href')==='/stage/hiragana')).toBe(true);
  });
});

describe('review question screen',()=>{
  it('does not reveal the answer on listening questions and offers only the sound button',async()=>{
    const questions=[
      {id:'a1',kind:'audio-tiles-word',difficulty:4,format:'choice',prompt:'あい',promptSubtext:'Ouça a palavra e escolha',audioPrompt:'あい',options:['あい','うえ'],type:'romaji_to_char'},
      {id:'v1',kind:'char-choice-romaji',difficulty:1,format:'choice',prompt:'か',promptSubtext:'Qual é a leitura?',options:['ka','ki'],type:'char_to_romaji'},
    ];
    vi.stubGlobal('fetch',vi.fn(async()=>({ok:true,json:async()=>({attemptId:'x',mode:'short',questions})})));
    render(<ReviewRunner moduleId="hiragana-vogais" title="Vogais"/>);
    fireEvent.click(await screen.findByRole('button',{name:/Começar revisão/}));
    await screen.findByText('Ouça a palavra e escolha');
    expect(screen.getByRole('button',{name:/Ouvir pronúncia/})).toBeDefined();
    // O prompt visual (あい) só aparece como opção de resposta, nunca como enunciado.
    expect(screen.queryByTestId('question-prompt')).toBeNull();
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('1');
    fireEvent.click(screen.getByRole('button',{name:'あい'}));
    await screen.findByText('Qual é a leitura?');
    expect(screen.getByTestId('question-prompt').textContent).toContain('か');
  });
});

describe('review sounds',()=>{
  it('plays the correct or wrong sound for each answer, judged by the question hashes already on the page',async()=>{
    const { hashAnswer }=await import('@/lib/exercises/answers');
    const questions=[0,1].map((i)=>({id:`s${i}`,format:'choice',prompt:`Som ${i+1}`,options:['a','i'],type:'char_to_romaji',acceptedHashes:[hashAnswer('a','choice')]}));
    vi.stubGlobal('fetch',vi.fn(async(url:string)=>url.endsWith('/start')?{ok:true,json:async()=>({attemptId:'x',mode:'short',questions})}:{ok:true,json:async()=>({mode:'short',passed:true,correct_answers:1,total:2,restored_rp:0})}));
    vi.mocked(playSfx).mockClear();
    render(<ReviewRunner moduleId="hiragana-vogais" title="Vogais"/>);
    fireEvent.click(await screen.findByRole('button',{name:/Começar revisão/}));
    await screen.findByText('Som 1');
    fireEvent.click(screen.getByRole('button',{name:/^a$/}));
    expect(playSfx).toHaveBeenLastCalledWith('correct');
    await screen.findByText('Som 2');
    fireEvent.click(screen.getByRole('button',{name:/^i$/}));
    expect(playSfx).toHaveBeenLastCalledWith('wrong');
    expect(vi.mocked(playSfx).mock.calls.map(([name])=>name)).toEqual(['correct','wrong']);
  });
});

describe('review title',()=>{
  it('shows only "Revisão · módulo" at the top, without the long explanation',async()=>{
    const questions=[{id:'t1',format:'choice',prompt:'Título',options:['a','i'],type:'char_to_romaji'}];
    vi.stubGlobal('fetch',vi.fn(async()=>({ok:true,json:async()=>({attemptId:'x',mode:'short',questions})})));
    render(<ReviewRunner moduleId="hiragana-vogais" title="Vogais"/>);
    fireEvent.click(await screen.findByRole('button',{name:/Começar revisão/}));
    await screen.findByText('Título');
    const heading=screen.getByRole('heading',{level:1});
    expect(heading.textContent).toBe('Revisão·Vogais');
    expect(screen.queryByText(/Versão simplificada|para recuperar/)).toBeNull();
  });
});


describe('feedback visual da revisão',()=>{
  it('mostra a escolha errada e a correta antes de avançar',async()=>{
    const { hashAnswer }=await import('@/lib/exercises/answers');
    const questions=[{id:'one',format:'choice',prompt:'あ',options:['a','i'],type:'char_to_romaji',acceptedHashes:[hashAnswer('a','choice')]},{id:'two',format:'choice',prompt:'い',options:['a','i'],type:'char_to_romaji',acceptedHashes:[hashAnswer('i','choice')]}];
    vi.stubGlobal('fetch',vi.fn(async()=>({ok:true,json:async()=>({attemptId:'x',mode:'short',questions})})));
    render(<ReviewRunner moduleId="hiragana-vogais" title="Vogais"/>);
    fireEvent.click(await screen.findByRole('button',{name:/Começar revisão/}));
    fireEvent.click(screen.getByRole('button',{name:'i'}));
    expect(screen.getByRole('button',{name:/i/}).getAttribute('data-state')).toBe('wrong');
    expect(screen.getByLabelText('Esta era a resposta certa').closest('button')?.getAttribute('data-state')).toBe('reveal');
    await screen.findByText('い');
  });
});
