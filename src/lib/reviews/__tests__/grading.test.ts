// @vitest-environment node
import { beforeEach,describe,expect,it,vi } from 'vitest';
import { finishReview } from '../service';
import { supabase } from '@/lib/db/client';
const {query,rpc}=vi.hoisted(()=>({query:vi.fn(),rpc:vi.fn()}));
vi.mock('@/lib/db/client',()=>({supabase:{from:()=>({select:()=>({eq:()=>({eq:()=>({maybeSingle:query})})})}),rpc}}));
vi.mock('@/lib/content/repository',()=>({getContent:vi.fn()}));
const attempt={id:'attempt',user_id:'student',module_id:'hiragana-vogais',questions:[{id:'a',format:'choice',accepted:['a']},{id:'b',format:'typed',accepted:['i']}],completed_at:null};
describe('review grading stays on the server',()=>{
  beforeEach(()=>{vi.clearAllMocks();query.mockResolvedValue({data:attempt,error:null});rpc.mockResolvedValue({data:{passed:true,correct_answers:2,restored_rp:35},error:null});});
  it('grades against private server answers and passes no browser-provided score or RP',async()=>{
    const result=await finishReview('student','attempt',[{questionId:'a',selectedOption:'a'},{questionId:'b',selectedOption:'wrong'}]);
    expect(supabase).toBeTruthy();
    expect(rpc).toHaveBeenCalledWith('finish_module_review',{p_user_id:'student',p_attempt_id:'attempt',p_correct:1});
    expect(result.questions).toBeUndefined();
  });
  it('rejects missing answers, unknown IDs, duplicate IDs and cross-user attempts',async()=>{
    await expect(finishReview('student','attempt',[])).rejects.toThrow();
    await expect(finishReview('student','attempt',[{questionId:'a',selectedOption:'a'},{questionId:'a',selectedOption:'a'}])).rejects.toThrow();
    await expect(finishReview('student','attempt',[{questionId:'a',selectedOption:'a'},{questionId:'forged',selectedOption:'i'}])).rejects.toThrow();
    await expect(finishReview('other','attempt',[{questionId:'a',selectedOption:'a'},{questionId:'b',selectedOption:'i'}])).rejects.toThrow();
    expect(rpc).not.toHaveBeenCalled();
  });
});
