'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, BookOpen, Check, RotateCw, Volume2, AlertCircle } from 'lucide-react';
import type { ClientQuestion } from '@/lib/exercises/generator';
import { QuestionAnswer } from '@/components/exercises/QuestionAnswer';
import { DifficultyBadge } from '@/components/exercises/DifficultyBadge';
import { playJapaneseText } from '@/lib/audio/speech';
import './ReviewRunner.css';

type Result={mode:'short'|'full';passed:boolean;correct_answers:number;total:number;restored_rp:number};
export function ReviewRunner({moduleId,title}:{moduleId:string;title:string}) {
  const [questions,setQuestions]=useState<ClientQuestion[]>([]),[attemptId,setAttemptId]=useState(''),[mode,setMode]=useState<'short'|'full'>('short');
  const [answers,setAnswers]=useState<{questionId:string;selectedOption:string}[]>([]),[result,setResult]=useState<Result|null>(null);
  const [loading,setLoading]=useState(true),[submitting,setSubmitting]=useState(false),[error,setError]=useState<string|null>(null),[reload,setReload]=useState(0);
  const sending=useRef(false);
  useEffect(()=>{
    const controller=new AbortController();
    fetch(`/api/reviews/${encodeURIComponent(moduleId)}/start`,{method:'POST',signal:controller.signal})
      .then(async(res)=>{const data=await res.json();if(!res.ok)throw new Error(data.error);setAttemptId(data.attemptId);setMode(data.mode);setQuestions(data.questions);setLoading(false);})
      .catch((err)=>{if(!controller.signal.aborted){setError(err.message);setLoading(false);}});
    return()=>controller.abort();
  },[moduleId,reload]);
  async function submit(completed=answers) {
    if(sending.current)return;
    sending.current=true;setSubmitting(true);setError(null);
    try {
      const res=await fetch('/api/reviews/finish',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({attemptId,answers:completed})});
      const data=await res.json();if(!res.ok)throw new Error(data.error);
      setResult(data);
    }catch(err){setError(err instanceof Error?err.message:'Não foi possível registrar a revisão.');}
    finally{sending.current=false;setSubmitting(false);}
  }
  function answer(value:string) {
    if(sending.current||answers.length>=questions.length)return;
    const completed=[...answers,{questionId:questions[answers.length].id,selectedOption:value}];
    setAnswers(completed);
    if(completed.length===questions.length)void submit(completed);
  }
  function restart() {setResult(null);setAnswers([]);setQuestions([]);setLoading(true);setError(null);setReload((n)=>n+1);}
  const current=questions[answers.length];
  return <main className="review-runner"><Link href="/elo" className="review-back"><ArrowLeft size={16}/>Voltar ao Elo</Link><header><p><BookOpen size={17}/>{mode==='full'?'Recuperação · teste completo':'Revisão de memorização'}</p><h1>{title}</h1><span>{mode==='full'?'Acerte todas as questões para recuperar os 55 RP.':'Versão simplificada, sem cronômetro. Acerte 80% ou mais para recuperar 35 RP.'}</span></header>
    {error&&<div className="review-error" role="alert"><AlertCircle size={18}/>{error}</div>}
    {loading?<div className="review-card review-center" role="status">Preparando sua revisão…</div>:result?<section className="review-card review-result"><span className="review-result-icon">{result.passed?<Check/>:<RotateCw/>}</span><h2>{result.passed?'Conteúdo em dia!':result.mode==='short'?'Vamos reforçar esse conteúdo.':'Continue praticando.'}</h2><strong>{result.correct_answers}/{result.total} acertos · {Math.round(result.correct_answers/result.total*100)}%</strong><p>{result.passed?`${result.restored_rp} RP recuperados. O próximo intervalo aumentou em 12 horas.`:result.mode==='short'?'Os 35 RP do desafio final e os 20 RP de conclusão estão suspensos. Passe no teste completo com 100% de acertos para recuperar os 55 RP.':'Os 55 RP continuam suspensos. Você pode tentar novamente. Seu progresso e os módulos seguintes permanecem liberados.'}</p>{!result.passed&&<button onClick={restart} className="review-primary">{result.mode==='short'?'Fazer teste completo':'Tentar novamente'}</button>}<Link href="/elo">Ver meu Elo</Link></section>:current?<section className="review-card"><div className="review-question-meta"><span>Questão {answers.length+1} de {questions.length}</span><DifficultyBadge level={current.difficulty??1}/></div><div className="review-track"><span style={{width:`${answers.length/questions.length*100}%`}}/></div><h2 className="review-prompt">{current.prompt}</h2>{current.promptSubtext&&<p className="review-subtext">{current.promptSubtext}</p>}{current.audioPrompt&&<button className="review-audio" onClick={()=>playJapaneseText(current.audioPrompt!)}><Volume2 size={20}/>Ouvir pronúncia</button>}<QuestionAnswer key={current.id} question={current} onAnswer={answer} disabled={submitting}/></section>:<section className="review-card review-center">{submitting?<p role="status">Conferindo suas respostas…</p>:answers.length===questions.length&&attemptId?<button className="review-primary" onClick={()=>void submit()}>Reenviar resultado</button>:<button className="review-primary" onClick={restart}>Tentar carregar novamente</button>}</section>}
  </main>;
}
