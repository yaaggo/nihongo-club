// @vitest-environment node
import { describe, expect, it } from 'vitest';
import * as content from '@/lib/content/data';
import { applyCommand, snapshot } from '../engine';
import type { DuelActor } from '../engine';
import { TUG, type DuelCommand, type DuelStore, type TugMatch } from '../types';
const a: DuelActor = { id: 'a', name: 'A', avatar: null, modules: ['hiragana-vogais', 'hiragana-linha-k'] };
const b: DuelActor = { ...a, id: 'b', name: 'B' };
const tab = (p: DuelActor) => `tab-${p.id}-12345678`;
const run = (s: DuelStore, p: DuelActor, cmd: Record<string, unknown>, now: number) => applyCommand(s, p, { tab: tab(p), ...cmd } as DuelCommand, now, content);
function game() { const s: DuelStore = { queue: [], matches: [] }; run(s,a,{action:'join',mode:'tug'},1000); run(s,b,{action:'join',mode:'tug'},1100); const m=s.matches[0] as TugMatch; run(s,a,{action:'ready',matchId:m.id},1200); run(s,b,{action:'ready',matchId:m.id},1200); return {s,m}; }
describe('cabo de guerra', () => {
 it('shares sanitized questions and advances independent cursors, including idempotent retry', () => {
  const {s,m}=game(), now=m.startsAt+10, ia=m.players.findIndex(p=>p.id===a.id);
  const first=snapshot(s,a.id,tab(a),now,1,true).tug!;
  expect(first.question).toEqual(snapshot(s,b.id,tab(b),now,1,true).tug!.question);
  expect(first.question).not.toHaveProperty('accepted');
  expect(m.questions.every(q=>q.format==='choice' || q.format==='typed')).toBe(true);
  const q=m.questions[0], cmd={action:'answer',matchId:m.id,round:1,questionId:q.id,requestId:'answer-12345678',value:q.accepted[0]};
  run(s,a,cmd,now); run(s,a,cmd,now+1);
  expect(m.answers[ia]).toHaveLength(1); expect(m.position).toBe(ia===0?1:-1);
  expect(snapshot(s,b.id,tab(b),now+2,2,true).tug!.question!.id).toBe(q.id);
  expect(snapshot(s,a.id,tab(a),now+2,2,true).tug!.question!.id).not.toBe(q.id);
 });
 it('finishes at the deadline as a draw and rejects late answers', () => {
  const {s,m}=game(); const q=m.questions[0];
  expect(()=>run(s,a,{action:'answer',matchId:m.id,round:1,questionId:q.id,requestId:'answer-12345678',value:q.accepted[0]},m.deadlineAt)).toThrow();
  run(s,a,{action:'sync',matchId:m.id},m.deadlineAt+TUG.settleMs);
  expect(m.phase).toBe('finished'); expect(m.reason).toBe('draw');
 });
 it('continues past a batch and finishes when the rope reaches the mark', () => {
  const {s,m}=game(), ia=m.players.findIndex(p=>p.id===a.id);
  for (let i=0;i<8;i++) {
    const q=m.questions[i];
    const cmd={action:'answer',matchId:m.id,round:1,questionId:q.id,requestId:`answer-${i}-12345678`,value:q.accepted[0]};
    run(s,a,cmd,m.startsAt+100+i);
    if (i===7) run(s,a,cmd,m.startsAt+200); // retry of a terminal answer must succeed without pulling again
  }
  expect(m.questions.length).toBeGreaterThan(5); expect(m.phase).toBe('finished'); expect(m.winner).toBe(a.id); expect(m.position).toBe(ia===0?8:-8);
  expect(m.answers[ia]).toHaveLength(8);
 });
 it('applies interleaved mistakes in opposite directions without advancing the other cursor', () => {
  const {s,m}=game(), now=m.startsAt+10, q=m.questions[0];
  const respond=(p: DuelActor, at: number) => run(s,p,{action:'answer',matchId:m.id,round:1,questionId:q.id,requestId:`miss-${p.id}-12345678`,value:'__incorrect__'},at);
  respond(a,now);
  const rival=snapshot(s,b.id,tab(b),now+1,1,true).tug!;
  expect(rival.answered).toBe(0);
  expect(rival.question?.id).toBe(q.id);
  expect(rival.position).toBe(rival.me===0?1:-1);
  respond(b,now+1);
  expect(m.position).toBe(0);
  expect(snapshot(s,a.id,tab(a),now+2,2,true).tug?.question).toEqual(snapshot(s,b.id,tab(b),now+2,2,true).tug?.question);
 });
 it('counts an answer received before the cutoff when its contested write retries during settlement', () => {
  const {s,m}=game(), q=m.questions[0], cutoff=m.deadlineAt;
  applyCommand(s,a,{action:'answer',tab:tab(a),matchId:m.id,round:1,questionId:q.id,requestId:'answer-12345678',value:q.accepted[0]},
    cutoff+20,content,cutoff-5);
  expect(snapshot(s,a.id,tab(a),cutoff+20,1,true).tug?.question).toBeNull();
  run(s,a,{action:'leave',matchId:m.id},cutoff+30);
  run(s,b,{action:'sync',matchId:m.id},cutoff+TUG.settleMs);
  expect(m.reason).toBe('time');
  expect(m.winner).toBe(a.id);
 });
});
