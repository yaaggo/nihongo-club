// @vitest-environment node
import {describe,expect,it} from 'vitest';
import {activeExercises} from '../active-sessions';
import {generateExerciseQuestions,toCompetitiveQuestion} from '../generator';
import {CHARACTERS} from '@/lib/content/data';
import {randomUUID} from 'node:crypto';

describe('competitive answer commitment',()=>{
  it('does not deliver local answer verifiers and commits each question only once',async()=>{
    const questions=generateExerciseQuestions('char_to_romaji',2,CHARACTERS.filter(c=>c.module_id==='hiragana-vogais'));
    const client=toCompetitiveQuestion(questions[0]);
    expect(client.acceptedHashes).toBeUndefined();expect(client.revealSealed).toBeUndefined();
    expect(client).not.toHaveProperty('accepted');expect(client).not.toHaveProperty('correctAnswer');
    const id=randomUUID(),user=randomUUID();
    await activeExercises.set(id,{attemptId:id,userId:user,exerciseId:'exercise',startedAt:Date.now(),questions,competitive:true});
    const answer=(index:number,value=questions[index].correctAnswer)=>activeExercises.answerExercise(id,user,'exercise',questions[index].id,value);
    await expect(answer(1)).rejects.toThrow('atual');
    const feedback=await answer(0);expect(feedback.isCorrect).toBe(true);
    expect(await answer(0)).toEqual(feedback);
    await expect(answer(0,'changed')).rejects.toThrow('respondida');
    await expect(activeExercises.answerExercise(id,randomUUID(),'exercise',questions[1].id,'a')).rejects.toThrow('indisponível');
    expect((await activeExercises.get(id))?.submittedAnswers).toHaveLength(1);
    await answer(1);expect((await activeExercises.get(id))?.submittedAnswers).toHaveLength(2);
  });
});
