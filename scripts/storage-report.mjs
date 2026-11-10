import {createClient} from '@supabase/supabase-js';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';

if(existsSync('.env.local'))process.loadEnvFile('.env.local');
const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
if(!url||!key)throw new Error('Configure NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no ambiente local.');
const client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
async function all(table,columns){
  const rows=[];
  for(let from=0;;from+=1000){
    const {data,error}=await client.from(table).select(columns).order('id').range(from,from+999);
    if(error)throw new Error(`Falha ao ler ${table}: ${error.code}`);
    rows.push(...data);if(data.length<1000)return rows;
  }
}
async function objects(bucket,prefix=''){
  const rows=[];
  for(let offset=0;;offset+=1000){
    const {data,error}=await client.storage.from(bucket).list(prefix,{limit:1000,offset,sortBy:{column:'name',order:'asc'}});
    if(error)throw new Error(`Falha ao listar bucket ${bucket}.`);
    for(const item of data){
      const path=prefix?`${prefix}/${item.name}`:item.name;
      if(item.id)rows.push({key:path,createdAt:item.created_at,bytes:Number(item.metadata?.size)||0});
      else rows.push(...await objects(bucket,path));
    }
    if(data.length<1000)return rows;
  }
}
const [profiles,boards,revisions]=await Promise.all([all('profiles','id,avatar_url,banner_url'),all('boards','id,content_key'),all('board_revisions','id,storage_key')]);
const avatarBucket=process.env.NEXT_PUBLIC_SUPABASE_STORAGE_BUCKET||'avatars';
const mediaReferences=new Map([...new Set([avatarBucket,'profile-media'])].map(bucket=>[bucket,new Set()]));
for(const person of profiles)for(const value of[person.avatar_url,person.banner_url]){
  try{const path=new URL(value).pathname;for(const [bucket,references]of mediaReferences){const prefix=`/storage/v1/object/public/${bucket}/`;if(path.startsWith(prefix))references.add(decodeURIComponent(path.slice(prefix.length)));}}catch{/* External pictures and data URLs are not stored in these buckets. */}
}
const boardReferences=new Set([...boards.map(board=>board.content_key||`${board.id}.json.gz`),...revisions.map(revision=>revision.storage_key)]);
const report={generatedAt:new Date().toISOString(),mode:'read-only',minimumAgeDays:30,buckets:[]};
for(const [bucket,references]of[...mediaReferences,['board-content',boardReferences]]){
  const files=await objects(bucket),cutoff=Date.now()-30*86400000;
  const candidates=files.filter(file=>!references.has(file.key)&&Date.parse(file.createdAt)<cutoff);
  report.buckets.push({bucket,totalObjects:files.length,candidateBytes:candidates.reduce((total,file)=>total+file.bytes,0),candidates});
}
const destination=resolve('reports',`storage-${new Date().toISOString().replace(/[:.]/g,'-')}.json`);
mkdirSync(dirname(destination),{recursive:true});writeFileSync(destination,JSON.stringify(report,null,2),{flag:'wx'});
console.log(JSON.stringify({report:destination,mode:report.mode,buckets:report.buckets.map(({bucket,totalObjects,candidates,candidateBytes})=>({bucket,totalObjects,candidates:candidates.length,candidateBytes}))}));
