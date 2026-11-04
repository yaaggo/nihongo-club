// @vitest-environment node
import { describe,expect,it,vi } from 'vitest';
import { POST as start } from '@/app/api/reviews/[moduleId]/start/route';
import { POST as finish } from '@/app/api/reviews/finish/route';
import { startReview,finishReview } from '../service';
vi.mock('@/lib/auth/get-user',()=>({getCurrentUser:async()=>null}));
vi.mock('../service',()=>({startReview:vi.fn(),finishReview:vi.fn()}));
describe('review authentication',()=>{
  it('rejects unauthenticated starts and results before accessing questions or score functions',async()=>{
    expect((await start(new Request('http://localhost/api/reviews/module/start',{method:'POST'}),{params:Promise.resolve({moduleId:'module'})})).status).toBe(401);
    expect((await finish(new Request('http://localhost/api/reviews/finish',{method:'POST'}))).status).toBe(401);
    expect(startReview).not.toHaveBeenCalled();expect(finishReview).not.toHaveBeenCalled();
  });
});
