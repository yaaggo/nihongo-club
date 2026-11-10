/** Read every deterministic page rather than silently accepting PostgREST's 1,000-row cap. */
export async function readAllPages<T>(page:(from:number,to:number)=>PromiseLike<{data:T[]|null;error:{message:string}|null}>):Promise<T[]>{
  const rows:T[]=[];
  for(let from=0;;from+=1000){
    const {data,error}=await page(from,from+999);
    if(error)throw new Error(error.message);
    rows.push(...(data??[]));
    if((data?.length??0)<1000)return rows;
  }
}
