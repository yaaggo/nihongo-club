import {AsyncLocalStorage} from 'node:async_hooks';
import {RequestError,requestErrorResponse} from './http/request';

type Operation = 'exercise.finish'|'exercise.answer'|'challenge.answer'|'board.load'|'board.save'|'flashcard.review'|'flashcard.deck'|'duel.command';
type Measurements = {queries:number;databaseMs:number;databaseErrors:number};
const current = new AsyncLocalStorage<Measurements>();

/** Counts HTTP database calls without recording URLs, query strings, headers or bodies. */
export const databaseFetch:typeof fetch = async (...args) => {
  const context=current.getStore();
  if(!context)return fetch(...args);
  const started=performance.now();context.queries++;
  try{const response=await fetch(...args);if(!response.ok)context.databaseErrors++;return response;}
  catch(error){context.databaseErrors++;throw error;}
  finally{context.databaseMs+=performance.now()-started;}
};

export function observeRoute<Args extends unknown[]>(operation:Operation,handler:(...args:Args)=>Promise<Response>){
  return async (...args:Args):Promise<Response> => {
    if(process.env.APP_METRICS!=='1'){
      try{return await handler(...args);}
      catch(error){if(error instanceof RequestError)return requestErrorResponse(error,'Serviço temporariamente indisponível.');throw error;}
    }
    const measurements:Measurements={queries:0,databaseMs:0,databaseErrors:0};
    const started=performance.now();let status=500;
    return current.run(measurements,async()=>{
      try{const response=await handler(...args);status=response.status;return response;}
      catch(error){if(error instanceof RequestError){status=error.status;return requestErrorResponse(error,'Serviço temporariamente indisponível.');}throw error;}
      finally{console.info(JSON.stringify({event:'app.operation',operation,status,durationMs:Math.round(performance.now()-started),queries:measurements.queries,databaseMs:Math.round(measurements.databaseMs),databaseErrors:measurements.databaseErrors}));}
    });
  };
}
