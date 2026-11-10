// @vitest-environment node
import {beforeEach,describe,expect,it,vi} from 'vitest';
vi.mock('@/lib/auth/get-user',()=>({getCurrentUser:async()=>({id:'owner',username:'owner',display_name:'Owner',avatar_url:null})}));
vi.mock('../service',async()=>{const actual=await vi.importActual<typeof import('../service')>('../service');return{...actual,createBoard:vi.fn(async()=> 'board'),moderateBoard:vi.fn(async()=>true),deleteBoard:vi.fn(async()=>true),joinBoard:vi.fn(async()=>({ok:true}))};});
import {POST as create} from '@/app/api/boards/route';
import {POST as moderate} from '@/app/api/boards/[id]/moderate/route';
import {POST as presence} from '@/app/api/boards/[id]/presence/route';
import {DELETE as remove} from '@/app/api/boards/[id]/route';
import {createBoard,moderateBoard,deleteBoard,joinBoard} from '../service';
const params={params:Promise.resolve({id:'board'})};
beforeEach(()=>vi.clearAllMocks());
describe('board mutation request boundaries',()=>{
  it('rejects cross-origin writes before performing any board mutation',async()=>{
    const request=()=>new Request('http://localhost/api/boards',{method:'POST',headers:{origin:'https://other.example','content-type':'application/json'},body:JSON.stringify({name:'Board',action:'kick',userId:'peer'})});
    expect((await create(request())).status).toBe(403);
    expect((await moderate(request(),params)).status).toBe(403);
    expect((await presence(request(),params)).status).toBe(403);
    expect((await remove(new Request('http://localhost/api/boards',{method:'DELETE',headers:{origin:'https://other.example'}}),params)).status).toBe(403);
    for(const mutate of[createBoard,moderateBoard,deleteBoard,joinBoard])expect(mutate).not.toHaveBeenCalled();
  });
  it('bounds streamed mutation bodies and accepts a valid same-origin request',async()=>{
    expect((await create(new Request('http://localhost/api/boards',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:'a'.repeat(3000)})}))).status).toBe(413);
    expect(createBoard).not.toHaveBeenCalled();
    expect((await create(new Request('http://localhost/api/boards',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:'Board',kind:'saved'})}))).status).toBe(201);
  });
});
