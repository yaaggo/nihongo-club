import type { FlashDirection } from './deck';

export interface PendingReview { reviewId:string;wordId:string;direction:FlashDirection;value:string;correct:boolean;at:number;roundId?:string;/** 'self' = nota do modo de confiança, sem texto para o servidor conferir. */ method?:'self' }
export interface SyncState { pending:number;error:string }
type ReviewStorage=Pick<Storage,'getItem'|'setItem'|'removeItem'|'key'|'length'>;

/** Each answer has its own key: two tabs never overwrite a shared pending array. */
export class ReviewOutbox {
  private pending=new Map<string,PendingReview>();
  private busy=false; private closed=false; private timer:ReturnType<typeof setTimeout>|undefined;
  private error='';
  private readonly prefix:string;
  constructor(userId:string,private readonly storage:ReviewStorage|null,private readonly send:(review:PendingReview)=>Promise<{ok:boolean;status:number}>,private readonly changed:(state:SyncState)=>void){this.prefix=`nihongo-flash-review:${userId}:`;}
  start(){this.load();void this.flush();}
  stop(){this.closed=true;clearTimeout(this.timer);}
  enqueue(review:PendingReview){
    this.pending.set(review.reviewId,review);
    try{this.storage?.setItem(this.prefix+review.reviewId,JSON.stringify(review));}catch{this.error='Não foi possível guardar respostas neste aparelho. Mantenha esta página aberta até sincronizar.';}
    this.emit();void this.flush();
  }
  private load(){
    try{
      for(let i=0;i<(this.storage?.length??0);i++){
        const key=this.storage!.key(i);if(!key?.startsWith(this.prefix))continue;
        const review=JSON.parse(this.storage!.getItem(key)??'null') as PendingReview|null;
        if(review&&typeof review.reviewId==='string'&&typeof review.wordId==='string'&&typeof review.value==='string'&&review.value.length<=512&&['jp-pt','pt-ro'].includes(review.direction)&&Number.isFinite(review.at))this.pending.set(review.reviewId,review);
      }
    }catch{this.error='Não foi possível ler todas as respostas pendentes deste aparelho.';}
    this.emit();
  }
  private emit(){if(!this.closed)this.changed({pending:this.pending.size,error:this.error});}
  async flush(){
    if(this.busy||this.closed)return;
    this.busy=true;clearTimeout(this.timer);this.load();
    try{
      for(const review of [...this.pending.values()].sort((a,b)=>a.at-b.at)){
        if(this.closed)return;
        const response=await this.send(review);
        if(!response.ok){
          this.error=response.status===401?'Entre novamente para sincronizar suas respostas.':response.status===403?'Uma resposta aguarda liberação da palavra. Seu resultado continua guardado neste aparelho.':'Não foi possível sincronizar agora. Suas respostas serão reenviadas.';
          break;
        }
        this.pending.delete(review.reviewId);this.storage?.removeItem(this.prefix+review.reviewId);this.error='';this.emit();
      }
    }catch{this.error='Sem conexão para sincronizar. Suas respostas serão reenviadas.';}
    finally{
      this.busy=false;this.emit();
      if(this.pending.size&&!this.closed)this.timer=setTimeout(()=>void this.flush(),15_000);
    }
  }
}
