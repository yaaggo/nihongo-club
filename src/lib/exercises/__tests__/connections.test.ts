import { describe, expect, it } from 'vitest';
import { createConnectionBoard } from '../connection-generator';
import { connectionPairKey, encodeConnections, readConnections, type ConnectionPair } from '../connections';
import { hashAnswer, isAnswerCorrect, isClientAnswerCorrect } from '../answers';
import { generateExerciseQuestions, getCumulativeCharacters, getCumulativeWords, toClientQuestion } from '../generator';

const entries = [['あ','a'],['い','i'],['う','u'],['え','e'],['お','o'],['か','ka'],['き','ki'],['く','ku'],['け','ke'],['こ','ko']].map(([kana,romaji])=>({kana,romaji}));

describe('connection hunting boards', () => {
  it.each(['balanced','progressive'] as const)('places difficult connection boards later in %s runs', (profile) => {
    const characters=getCumulativeCharacters('hiragana-linha-k'),words=getCumulativeWords('hiragana-linha-k');
    for(let run=0;run<10;run++) {
      const questions=generateExerciseQuestions('mixed',40,characters,words,{profile});
      const boards=questions.map((question,index)=>({question,index})).filter(({question})=>question.kind?.includes('connections'));
      expect(boards.length).toBeGreaterThan(0);
      for(const {question,index} of boards) {
        expect(question.difficulty).toBe(3);
        expect(index).toBeGreaterThanOrEqual(profile==='balanced'?24:20);
      }
    }
  });

  it.each([4,5,10])('always guarantees four disjoint solutions on a 4 × 4 grid from %i learned symbols', (count) => {
    for(let run=0;run<30;run++) {
      const generated=createConnectionBoard(entries.slice(0,count));
      const {connections:board}=generated;
      expect(board.tiles).toHaveLength(16);
      expect(new Set(board.tiles.map(t=>t.id)).size).toBe(16);
      expect(readConnections(generated.correctAnswer)).toHaveLength(4);
      expect(isAnswerCorrect('connections',generated.correctAnswer,generated.accepted)).toBe(true);
      expect(isClientAnswerCorrect('connections',generated.correctAnswer,undefined,board)).toBe(true);
      const allowed=new Set(entries.slice(0,count).flatMap(e=>[e.kana,e.romaji]));
      expect(board.tiles.every(t=>allowed.has(t.text))).toBe(true);
    }
  });

  it('accepts any available subset, in either order, including extra valid pairs', () => {
    const generated=createConnectionBoard(entries,{requiredPairs:4,tileCount:20});
    const board=generated.connections;
    const pairs:ConnectionPair[]=entries.map(entry=>[board.tiles.find(t=>t.text===entry.kana)!.id,board.tiles.find(t=>t.text===entry.romaji)!.id]);
    const alternative=encodeConnections(pairs.slice(-4).reverse().map(([a,b])=>[b,a]));
    expect(isAnswerCorrect('connections',alternative,generated.accepted)).toBe(true);
    expect(isClientAnswerCorrect('connections',alternative,undefined,board)).toBe(true);
  });

  it('rejects reused tiles, wrong readings, incomplete answers and forged IDs on client and server', () => {
    const generated=createConnectionBoard(entries);
    const pairs=readConnections(generated.correctAnswer)!;
    const invalid=[encodeConnections([pairs[0],pairs[0],pairs[2],pairs[3]]),encodeConnections(pairs.slice(0,3)),encodeConnections([[pairs[0][0],pairs[1][1]],[pairs[1][0],pairs[0][1]],pairs[2],pairs[3]]),encodeConnections([['forged',pairs[0][1]],...pairs.slice(1)]),'{}','null','[[1,2]]'];
    for(const answer of invalid){
      expect(isAnswerCorrect('connections',answer,generated.accepted)).toBe(false);
      expect(isClientAnswerCorrect('connections',answer,undefined,generated.connections)).toBe(false);
    }
    expect(generated.connections.pairHashes).toContain(hashAnswer(connectionPairKey(pairs[0])));
  });

  it('supports larger and smaller settings and refuses unsolvable pools', () => {
    expect(createConnectionBoard(entries,{requiredPairs:2,tileCount:8}).connections.tiles).toHaveLength(8);
    expect(createConnectionBoard(entries,{requiredPairs:6,tileCount:24}).connections.requiredPairs).toBe(6);
    expect(()=>createConnectionBoard(entries.slice(0,3))).toThrow();
    const questions=generateExerciseQuestions('mixed',30,getCumulativeCharacters('hiragana-vogais').slice(0,3),[]);
    expect(questions.some(q=>q.format==='connections')).toBe(false); // nem conexões nem fios sem conteúdo suficiente
  });

  it('integrates matching with bounded frequency, short words, difficulty and private answer keys', () => {
    const characters=getCumulativeCharacters('hiragana-linha-k'),words=getCumulativeWords('hiragana-linha-k');
    const questions=generateExerciseQuestions('mixed',40,characters,words,{profile:'progressive'});
    expect(questions.filter(q=>q.kind==='word-connections')).toHaveLength(1);
    const characterBoards=questions.filter(q=>q.kind==='char-connections');
    expect(characterBoards.length).toBeGreaterThan(0);
    expect(characterBoards.length).toBeLessThanOrEqual(4);
    for(const q of questions.filter(q=>q.kind?.includes('connections'))) {
      expect(q.difficulty).toBe(3);
      expect(q.connections!.tiles).toHaveLength(16);
      expect(toClientQuestion(q)).not.toHaveProperty('accepted');
      expect(toClientQuestion(q)).not.toHaveProperty('correctAnswer');
      if(q.kind==='word-connections') expect(q.connections!.tiles.every(t=>t.script==='kana'?t.text.length<=3:t.text.length<=6)).toBe(true);
    }
  });
});
