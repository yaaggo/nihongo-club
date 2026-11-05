'use client';

import { memo, useEffect, useState } from 'react';
import { ActivityHeader } from '@/components/ui/ActivityHeader';

/** Clock ticks update only this header, not the entire question and its controls. */
export const ChallengeActivityHeader = memo(function ChallengeActivityHeader({backHref,backLabel,strikesLeft,maxErrors,timeLimitMs,deadline,active,onExpire}:{backHref:string;backLabel:string;strikesLeft:number;maxErrors:number;timeLimitMs:number|null;deadline:number|null;active:boolean;onExpire:()=>void}) {
  const [remaining,setRemaining]=useState<number|null>(null);
  useEffect(()=>{
    if (!timeLimitMs || deadline===null || !active) return;
    let expired=false;
    const tick=()=>{
      const left=Math.max(0,deadline-Date.now());setRemaining(left);
      if(left===0&&!expired){expired=true;onExpire();}
    };
    const first=setTimeout(tick,0),timer=setInterval(tick,100);
    return()=>{clearTimeout(first);clearInterval(timer);};
  },[timeLimitMs,deadline,active,onExpire]);
  const left=remaining??timeLimitMs??0;
  return <ActivityHeader backHref={backHref} backLabel={backLabel} value={timeLimitMs?left:strikesLeft} max={timeLimitMs??maxErrors} progressLabel={timeLimitMs?'Tempo restante':'Vidas restantes'} counter={timeLimitMs?`${Math.ceil(left/1000)}s`:`${strikesLeft} / ${maxErrors} vidas`}/>;
});
