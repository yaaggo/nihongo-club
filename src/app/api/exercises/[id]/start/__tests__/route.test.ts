import { describe, expect, it, vi } from 'vitest';
import { POST } from '../route';
import * as content from '@/lib/content/data';
import { activeExercises } from '@/lib/exercises/active-sessions';
import { isAnswerCorrect } from '@/lib/exercises/answers';
import type { ClientQuestion, GeneratedQuestion } from '@/lib/exercises/generator';

vi.mock('@/lib/auth/get-user',()=>({getCurrentUser:async()=>({id:'student',username:'student',display_name:'Aluno',avatar_url:null})}));
vi.mock('@/lib/content/repository',()=>({getContent:async()=>content}));
vi.mock('@/lib/db',()=>({startExerciseAttempt:async()=>({id:'attempt',started_at:new Date().toISOString()})}));
vi.mock('@/lib/journey/config',()=>({getPersistedJourneyConfig:async()=>({steps:[],bonusCoords:[0,0]})}));
vi.mock('@/lib/journey/service',()=>({isExerciseUnlocked:async()=>true}));
vi.mock('@/lib/exercises/active-sessions',()=>({activeExercises:{set:vi.fn()}}));

describe('real exercise start integration',()=>{
  it.each(['char_to_romaji','romaji_to_char','word','mixed'])('includes connection boards in %s game rounds and keeps official answers on the server',async(type)=>{
    const exercise=content.EXERCISES.find(e=>e.module_id==='hiragana-vogais'&&e.exercise_type===type)!;
    const response=await POST(new Request(`http://localhost/api/exercises/${exercise.id}/start`,{method:'POST'}),{params:Promise.resolve({id:exercise.id})});
    expect(response.status).toBe(200);
    const body=await response.json();
    const boards=(body.questions as ClientQuestion[]).filter(q=>q.format==='connections' && q.kind?.includes('connections'));
    expect(boards.length).toBeGreaterThan(0);
    for(const q of boards){
      expect(q.connections!.tiles).toHaveLength(16);
      expect(q.connections!.requiredPairs).toBe(4);
      expect(q).not.toHaveProperty('accepted');
      expect(q).not.toHaveProperty('correctAnswer');
    }
    const saved=vi.mocked(activeExercises.set).mock.calls.at(-1)![1];
    for(const q of saved.questions.filter((q:GeneratedQuestion)=>q.format==='connections')){
      expect(isAnswerCorrect(q.format,q.correctAnswer,q.accepted)).toBe(true);
    }
  });
});
