import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { WritingPractice } from '../WritingPractice';
import { DAKUTEN_CHARACTERS } from '@/lib/content/dakuten';
import type { WritingDrawing, WritingPhase } from '@/lib/db';
vi.mock('next/navigation',()=>({useRouter:()=>({push:vi.fn(),refresh:vi.fn()})}));
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
describe('Dakuten writing',()=>{
 it('finishes a family without claiming the complete module',async()=>{
  const chars=DAKUTEN_CHARACTERS.slice(0,5);
  const initial: WritingDrawing[]=chars.flatMap(c=>(['trace','copy','memory'] as WritingPhase[]).map(phase=>({character_id:c.id,phase,stroke_count:c.stroke_count!,svg:`<svg>${'<path d="M0 0 L1 1" />'.repeat(c.stroke_count!)}</svg>`})));
  const fetchMock=vi.fn(async (...args:[RequestInfo | URL,RequestInit?])=>{void args;return {ok:true,json:async()=>({allDone:false})};});vi.stubGlobal('fetch',fetchMock);
  render(<WritingPractice userId="u" moduleId="hiragana-dakuten" stageSlug="hiragana" characters={chars} initial={initial} dakutenGroupId="g"/>);
  fireEvent.click(screen.getByRole('button',{name:'Concluir escrita'}));
  await waitFor(()=>expect(fetchMock).toHaveBeenCalledOnce());
  expect(fetchMock.mock.calls[0][0]).toContain('dakuten-writing');
  expect(await screen.findByText('Linha G concluída!')).toBeDefined();
  expect(screen.getByRole('link',{name:'Próxima: Linha Z'}).getAttribute('href')).toContain('write?grupo=z');
 });
});
