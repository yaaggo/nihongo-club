'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, BookOpen, Check, RotateCw, AlertCircle } from 'lucide-react';
import type { ClientQuestion } from '@/lib/exercises/generator';
import { QuestionStage } from '@/components/exercises/QuestionStage';
import { isClientAnswerCorrect, revealsTypedAnswer, TYPED_REVEAL_MS } from '@/lib/exercises/answers';
import { playSfx } from '@/lib/audio/sfx';
import { questionWidthClass } from '@/components/exercises/question-meta';
import { FocusCounter, FocusScreen } from '@/components/ui/FocusScreen';
import './ReviewRunner.css';

type Result={mode:'short'|'full';passed:boolean;correct_answers:number;total:number;restored_rp:number};
export function ReviewRunner({moduleId,title}:{moduleId:string;title:string}) {
  const [questions,setQuestions]=useState<ClientQuestion[]>([]),[attemptId,setAttemptId]=useState(''),[mode,setMode]=useState<'short'|'full'>('short');
  const [answers,setAnswers]=useState<{questionId:string;selectedOption:string}[]>([]),[result,setResult]=useState<Result|null>(null);
  const [loading,setLoading]=useState(true),[submitting,setSubmitting]=useState(false),[error,setError]=useState<string|null>(null),[reload,setReload]=useState(0);
  const sending=useRef(false);
  // Erro de digitação: mostra o que foi escrito e a resposta certa por um instante antes da próxima questão.
  const [reveal,setReveal]=useState<string|null>(null);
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
    if(sending.current||reveal!==null||answers.length>=questions.length)return;
    const asked=questions[answers.length];
    const correct=isClientAnswerCorrect(asked.format,value,asked.acceptedHashes,asked.connections);
    if(correct!==undefined)playSfx(correct?'correct':'wrong');   // a correção oficial continua sendo a do servidor, ao final
    const completed=[...answers,{questionId:questions[answers.length].id,selectedOption:value}];
    const advance=()=>{setReveal(null);setAnswers(completed);if(completed.length===questions.length)void submit(completed);};
    if(correct===false&&revealsTypedAnswer(asked)){setReveal(value);setTimeout(advance,TYPED_REVEAL_MS);}
    else advance();
  }
  function restart() {setResult(null);setAnswers([]);setQuestions([]);setLoading(true);setError(null);setReload((n)=>n+1);}
  const current=questions[answers.length];
  const modeText=mode==='full'?'Acerte todas as questões para recuperar os 55 RP.':'Versão simplificada, sem cronômetro. Acerte 80% ou mais para recuperar 35 RP.';
  if(!loading&&!result&&current)return <FocusScreen backHref="/stage/hiragana" backLabel="Voltar aos módulos" value={answers.length+1} max={questions.length} progressLabel="Progresso da revisão"
    center={<h1 className="review-focus-title flex items-center gap-2 min-w-0 font-semibold leading-tight whitespace-nowrap text-[17px] sm:text-[22px] lg:text-[26px]"><span className="text-white">{mode==='full'?'Recuperação':'Revisão'}</span><span className="text-[#8e898a]" aria-hidden="true">·</span><span className="text-[#e64c60] truncate max-w-[40vw] sm:max-w-[320px]">{title}</span></h1>}
    right={<FocusCounter current={answers.length+1} total={questions.length}/>}>
  <div className={`review-question w-full ${questionWidthClass(current)} mx-auto px-4 flex flex-col items-center`}>
    {error&&<div className="review-error w-full" role="alert"><AlertCircle size={18}/>{error}</div>}
    <QuestionStage question={current} onAnswer={answer} disabled={submitting||reveal!==null} highlight={reveal!==null?{value:reveal,isCorrect:false}:null}/>
  </div></FocusScreen>;
  return <main className="review-runner"><Link href="/stage/hiragana" className="review-back"><ArrowLeft size={16}/>Voltar aos módulos</Link><header><p><BookOpen size={17}/>{mode==='full'?'Recuperação · teste completo':'Revisão de memorização'}</p><h1>{title}</h1><span>{modeText}</span></header>
    {error&&<div className="review-error" role="alert"><AlertCircle size={18}/>{error}</div>}
    {loading?<div className="review-card review-center" role="status">Preparando sua revisão…</div>:result?<section className="review-card review-result"><span className="review-result-icon">{result.passed?<Check/>:<RotateCw/>}</span><h2>{result.passed?'Conteúdo em dia!':result.mode==='short'?'Vamos reforçar esse conteúdo.':'Continue praticando.'}</h2><strong>{result.correct_answers}/{result.total} acertos · {Math.round(result.correct_answers/result.total*100)}%</strong><p>{result.passed?`${result.restored_rp} RP recuperados. O próximo intervalo aumentou em 12 horas.`:result.mode==='short'?'Os 35 RP do desafio final e os 20 RP de conclusão estão suspensos. Passe no teste completo com 100% de acertos para recuperar os 55 RP.':'Os 55 RP continuam suspensos. Você pode tentar novamente. Seu progresso e os módulos seguintes permanecem liberados.'}</p>{!result.passed&&<button onClick={restart} className="review-primary">{result.mode==='short'?'Fazer teste completo':'Tentar novamente'}</button>}<Link href="/stage/hiragana" onClick={() => window.dispatchEvent(new Event("nihongo:review-check"))}>Voltar aos módulos</Link></section>:<section className="review-card review-center">{submitting?<p role="status">Conferindo suas respostas…</p>:answers.length===questions.length&&attemptId?<button className="review-primary" onClick={()=>void submit()}>Reenviar resultado</button>:<button className="review-primary" onClick={restart}>Tentar carregar novamente</button>}</section>}
  </main>;
}
