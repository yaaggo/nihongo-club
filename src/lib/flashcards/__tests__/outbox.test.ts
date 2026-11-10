// @vitest-environment node
import {describe,expect,it,vi} from 'vitest';
import {ReviewOutbox,type PendingReview} from '../outbox';
function storage(){const data=new Map<string,string>();return{get length(){return data.size;},getItem:(key:string)=>data.get(key)??null,setItem:(key:string,value:string)=>{data.set(key,value);},removeItem:(key:string)=>{data.delete(key);},key:(index:number)=>[...data.keys()][index]??null};}
const review:PendingReview={reviewId:'00000000-0000-4000-8000-000000000001',wordId:'word',direction:'jp-pt',value:'amor',correct:true,at:1};
describe('durable flashcard outbox',()=>{
  it('retains an HTTP failure, recovers after reopening and reuses the original id',async()=>{
    const disk=storage(),failed=vi.fn(async()=>({ok:false,status:503})),states=vi.fn();
    const first=new ReviewOutbox('user',disk,failed,states);first.enqueue(review);await first.flush();
    await vi.waitFor(()=>expect(failed).toHaveBeenCalledTimes(1));
    expect(disk.length).toBe(1);first.stop();
    const sent=vi.fn(async()=>({ok:true,status:200}));
    const second=new ReviewOutbox('user',disk,sent,states);second.start();
    await vi.waitFor(()=>expect(disk.length).toBe(0));
    expect(sent).toHaveBeenCalledWith(review);second.stop();
  });
  it('does not send another account’s pending answers',async()=>{
    const disk=storage();disk.setItem('nihongo-flash-review:other:'+review.reviewId,JSON.stringify(review));
    const send=vi.fn(async()=>({ok:true,status:200})),box=new ReviewOutbox('user',disk,send,vi.fn());box.start();await box.flush();
    expect(send).not.toHaveBeenCalled();expect(disk.length).toBe(1);box.stop();
  });
});
