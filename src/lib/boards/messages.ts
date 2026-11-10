import type {BoardItem,BoardMessage,BoardUser} from './types';
const record=(value:unknown):value is Record<string,unknown>=>!!value&&typeof value==='object'&&!Array.isArray(value);
const text=(value:unknown,max=80):value is string=>typeof value==='string'&&value.length>0&&value.length<=max;
const finite=(value:unknown,max=1_000_000)=>typeof value==='number'&&Number.isFinite(value)&&Math.abs(value)<=max;
export function isBoardItem(value:unknown):value is BoardItem{
  if(!record(value)||!text(value.id)||!text(value.author)||!record(value.tf)||!['x','y','r','s'].every(key=>finite(value.tf && (value.tf as Record<string,unknown>)[key]))||Number(value.tf.s)<=0||Number(value.tf.s)>100)return false;
  if(value.type==='image')return text(value.src,2_800_000)&&/^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/=]+$/.test(value.src)&&finite(value.w,100_000)&&finite(value.h,100_000);
  if(!text(value.color,40)||!finite(value.size,1000)||Number(value.size)<=0)return false;
  if(value.type==='stroke')return Array.isArray(value.pts)&&value.pts.length<=80_000&&value.pts.length%2===0&&value.pts.every(point=>finite(point));
  if(value.type==='text')return typeof value.text==='string'&&value.text.length<=10_000&&finite(value.w,100_000)&&finite(value.h,100_000);
  return value.type==='rect'&&finite(value.w,100_000)&&finite(value.h,100_000);
}

/** Sender identity comes from the RLS-protected channel, never from a payload field. */
export function authenticateBoardMessage(value:unknown,sender:BoardUser,ownerId:string):BoardMessage|null{
  if(!record(value))return null;
  switch(value.t){
    case 'hello':case 'ping':{
      const user=record(value.user)?value.user:{};
      return{t:value.t,user:{...sender,...(typeof user.color==='string'&&/^#[a-f0-9]{6}$/i.test(user.color)?{color:user.color}:{}),...(finite(user.cs,10_000_000_000_000)?{cs:user.cs as number}:{})}};
    }
    case 'bye':return{t:'bye',id:sender.id};
    case 'sync-req':return{t:'sync-req',from:sender.id};
    case 'sync':return text(value.to)&&Array.isArray(value.items)&&value.items.length<=6000&&value.items.every(isBoardItem)?{t:'sync',by:sender.id,to:value.to,items:value.items,muted:sender.id===ownerId&&Array.isArray(value.muted)?value.muted.filter((id):id is string=>text(id)).slice(0,1000):[]}:null;
    case 'add':return isBoardItem(value.item)?{t:'add',item:{...value.item,author:sender.id}}:null;
    case 'live':return text(value.id)&&text(value.color,40)&&finite(value.size,1000)&&Array.isArray(value.pts)&&value.pts.length<=10_000&&value.pts.length%2===0&&value.pts.every(point=>finite(point))?{t:'live',id:value.id,by:sender.id,color:value.color,size:value.size as number,pts:value.pts as number[],reset:value.reset===true}:null;
    case 'del':return Array.isArray(value.ids)&&value.ids.length<=6000&&value.ids.every(id=>text(id))?{t:'del',ids:value.ids,by:sender.id}:null;
    case 'upd':{
      if(!text(value.id)||!record(value.patch))return null;
      const patch:Record<string,string|number>={};
      for(const [key,item]of Object.entries(value.patch)){
        if(['x','y','r','s','w','h'].includes(key)&&finite(item)&&(key!=='s'||Number(item)>0&&Number(item)<=100))patch[key]=item as number;
        else if(key==='color'&&text(item,40)||key==='text'&&typeof item==='string'&&item.length<=10_000)patch[key]=item as string;
        else return null;
      }
      return{t:'upd',id:value.id,by:sender.id,patch};
    }
    case 'cur':return(value.hide===true||finite(value.x)&&finite(value.y))?{t:'cur',by:sender.id,x:value.x as number|undefined,y:value.y as number|undefined,hide:value.hide===true,tool:['select','hand','pen','eraser','text','rect'].includes(String(value.tool))?value.tool as 'pen':'select'}:null;
    case 'mod':return sender.id===ownerId&&['mute','unmute','kick','clear'].includes(String(value.action))&&(value.userId===undefined||text(value.userId))?{t:'mod',by:sender.id,action:value.action as 'mute',userId:value.userId as string|undefined}:null;
    default:return null;
  }
}
