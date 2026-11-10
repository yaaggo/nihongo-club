'use client';
import {useEffect,useRef,useState} from 'react';
import type {BoardRevisionSummary} from '@/lib/boards/service';
import './BoardHistory.css';

export function BoardHistory({boardId,beforeOpen}:{boardId:string;beforeOpen:()=>Promise<boolean>}){
  const [open,setOpen]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const [data,setData]=useState<{version:number;revisions:BoardRevisionSummary[]}>({version:0,revisions:[]});
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{if(open){const prior=document.activeElement as HTMLElement|null;dialog.current?.showModal();return()=>prior?.focus();}},[open]);
  async function show(){
    setBusy(true);setError('');
    try{if(!(await beforeOpen()))throw new Error('Salve ou exporte as alterações pendentes antes de abrir o histórico.');const response=await fetch(`/api/boards/${boardId}/revisions`,{cache:'no-store'});if(!response.ok)throw new Error('Não foi possível carregar o histórico.');setData(await response.json());setOpen(true);}catch(error){setError(error instanceof Error?error.message:'Erro ao abrir histórico.');}finally{setBusy(false);}
  }
  async function restore(revisionId:string){
    setBusy(true);setError('');
    try{const response=await fetch(`/api/boards/${boardId}/revisions`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({revisionId,expectedVersion:data.version})});const result=await response.json();if(!response.ok)throw new Error(result.error||'Não foi possível restaurar.');window.location.reload();}catch(error){setError(error instanceof Error?error.message:'Erro ao restaurar.');setBusy(false);}
  }
  return <><button type="button" disabled={busy} onClick={()=>void show()}>Histórico de versões</button>
    {!open&&error&&<p role="alert">{error}</p>}
    {open&&<dialog ref={dialog} className="board-history-dialog" aria-labelledby="board-history-title" onCancel={event=>{event.preventDefault();if(!busy)setOpen(false);}}>
      <header><h2 id="board-history-title">Histórico do quadro</h2><button type="button" disabled={busy} onClick={()=>setOpen(false)}>Fechar</button></header>
      <p>Últimas 10 versões. Restaurar cria um novo salvamento e mantém as versões anteriores dentro desse limite.</p>
      {error&&<p role="alert">{error}</p>}
      <ul>{data.revisions.map(revision=><li key={revision.id} style={{display:'flex',justifyContent:'space-between',gap:16,padding:12}}><span>Versão {revision.version} · {new Date(revision.savedAt).toLocaleString('pt-BR')}</span><button type="button" disabled={busy||revision.version===data.version} onClick={()=>void restore(revision.id)}>Restaurar</button></li>)}</ul>
      {!data.revisions.length&&<p>Ainda não há versões salvas.</p>}
    </dialog>}
  </>;
}
