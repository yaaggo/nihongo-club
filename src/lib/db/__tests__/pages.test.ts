// @vitest-environment node
import {describe,expect,it,vi} from 'vitest';
import {readAllPages} from '../pages';
describe('complete paginated reads',()=>{
  it('includes the 1,001st account and fails visibly if a later page is unavailable',async()=>{
    const rows=Array.from({length:1001},(_,id)=>({id}));
    const page=vi.fn(async(from:number,to:number)=>({data:rows.slice(from,to+1),error:null}));
    expect(await readAllPages(page)).toEqual(rows);expect(page).toHaveBeenNthCalledWith(2,1000,1999);
    const broken=vi.fn().mockResolvedValueOnce({data:rows.slice(0,1000),error:null}).mockResolvedValueOnce({data:null,error:{message:'Unavailable'}});
    await expect(readAllPages(broken)).rejects.toThrow('Unavailable');
  });
});
