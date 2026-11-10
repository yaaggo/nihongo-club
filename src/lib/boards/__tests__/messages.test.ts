// @vitest-environment node
import {describe,expect,it} from 'vitest';
import {authenticateBoardMessage,isBoardItem} from '../messages';
import {createAssembler} from '../transport';
const peer={id:'peer',name:'Peer',avatar:null};
describe('identity from a protected sender channel',()=>{
  it('ignores forged author and presence identities',()=>{
    const item={id:'stroke',type:'stroke',author:'owner',color:'#fff',size:2,pts:[0,0,2,2],tf:{x:0,y:0,r:0,s:1}};
    expect(authenticateBoardMessage({t:'add',item},peer,'owner')).toMatchObject({item:{author:'peer'}});
    expect(authenticateBoardMessage({t:'hello',user:{id:'owner',name:'Owner'}},peer,'owner')).toEqual({t:'hello',user:peer});
    expect(authenticateBoardMessage({t:'mod',by:'owner',action:'clear'},peer,'owner')).toBeNull();
  });
  it('does not accept moderation state in a non-owner snapshot',()=>{
    expect(authenticateBoardMessage({t:'sync',to:'other',items:[],muted:['owner']},peer,'owner')).toMatchObject({by:'peer',muted:[]});
  });
  it('rejects non-finite geometry and unbounded chunk declarations',()=>{
    expect(isBoardItem({id:'x',author:'a',type:'rect',color:'#fff',size:2,w:Infinity,h:10,tf:{x:0,y:0,r:0,s:1}})).toBe(false);
    const assemble=createAssembler();
    expect(assemble({id:'x',i:0,n:1_000_000,data:'x'})).toBeNull();
    expect(assemble({id:'x',i:-1,n:2,data:'x'})).toBeNull();
  });
});
