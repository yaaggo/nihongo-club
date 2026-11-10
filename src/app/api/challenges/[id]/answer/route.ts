import {observeRoute} from '@/lib/observability';
import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import { getStageChallengeLeaderboard, getUserChallengeBest } from '@/lib/db';
import { generateSingleChallengeQuestion, generateTimeModeQuestion, toCompetitiveQuestion, getCumulativeCharacters, getCumulativeWords } from '@/lib/exercises/generator';
import { readJson, requestErrorResponse } from '@/lib/http/request';
import { isAnswerCorrect } from '@/lib/exercises/answers';
import { getContent } from '@/lib/content/repository';
import { activeChallenges } from '@/lib/exercises/active-sessions';
import { fillTimeQuestionBuffer } from '@/lib/exercises/challenge-buffer';
import { CHALLENGE_UNLOCKS } from '@/lib/journey/service';
import { beatsRecord } from '@/lib/challenges/record';

type Answer = { questionId: string; selectedOption: string };

async function handlePOST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const body = await readJson(request, 160 * 1024);
    // Start after receiving the body, before authentication/database latency.
    const receivedAt = Date.now();
    const { id: challengeId } = await params;
    const { attemptId } = body;
    const answers: Answer[] = Array.isArray(body.answers) ? body.answers : [{ questionId: body.questionId, selectedOption: body.selectedOption }];
    if (typeof attemptId !== 'string' || answers.length > 32 || answers.some(a => !a || typeof a.questionId !== 'string' || typeof a.selectedOption !== 'string' || a.selectedOption.length > 4096) || new Set(answers.map(a => a.questionId)).size !== answers.length) {
      return NextResponse.json({ error: 'Respostas da tentativa inválidas.' }, { status: 400 });
    }
    const [user, content, session] = await Promise.all([getCurrentUser(), getContent(), activeChallenges.get(attemptId)]);
    if (!user) return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
    if (!session || session.userId !== user.id || session.challengeId !== challengeId) {
      return NextResponse.json({ error: 'Tentativa não encontrada ou já encerrada.' }, { status: 400 });
    }
    const challenge = content.STAGE_CHALLENGES.find(c => c.id === challengeId);
    if (!challenge) return NextResponse.json({ error: 'Desafio não encontrado.' }, { status: 404 });
    const timeLimit = challenge.time_limit_ms;
    if (!timeLimit && answers.length !== 1) return NextResponse.json({ error: 'Responda uma questão por vez neste desafio.' }, { status: 400 });
    const timedOut = timeLimit != null && receivedAt - session.startedAt >= timeLimit;
    const previousQuestionId = session.currentQuestion.id;
    const targetModuleId = session.moduleId ?? CHALLENGE_UNLOCKS[challengeId]?.moduleId;
    const chars = targetModuleId ? getCumulativeCharacters(targetModuleId, content) : undefined;
    const words = targetModuleId ? getCumulativeWords(targetModuleId, content) : undefined;
    let correctOption = session.currentQuestion.correctAnswer;
    let isCorrect = false;
    if (!timedOut) {
      for (const answer of answers) {
        if (answer.questionId !== session.currentQuestion.id) {
          return NextResponse.json({ error: 'A pergunta enviada não corresponde à pergunta ativa.' }, { status: 400 });
        }
        correctOption = session.currentQuestion.correctAnswer;
        isCorrect = isAnswerCorrect(session.currentQuestion.format, answer.selectedOption, session.currentQuestion.accepted);
        if (isCorrect) session.correctAnswers++; else session.incorrectAnswers++;
        if (session.incorrectAnswers >= challenge.max_errors) break;
        session.currentQuestion = timeLimit
          ? session.upcomingQuestions?.shift() ?? generateTimeModeQuestion(session.currentQuestion.id, chars, words, { currentModuleId: targetModuleId })
          : generateSingleChallengeQuestion(session.currentQuestion.id, chars, { currentModuleId: targetModuleId });
      }
    }
    const isFinished = timedOut || session.incorrectAnswers >= challenge.max_errors;
    if (isFinished) {
      // O melhor resultado ANTES desta partida (depois de gravar ela já entra na conta): serve para saber se é um novo recorde.
      const previous = await getUserChallengeBest(user.id, challengeId);
      const completed = await activeChallenges.commitChallenge(session, previousQuestionId, true);
      if (!completed) return NextResponse.json({ error: 'Resposta já processada.' }, { status: 409 });
      const [personalBest, leaderboard] = await Promise.all([getUserChallengeBest(user.id, challengeId), getStageChallengeLeaderboard(challengeId)]);
      const previousBest = previous ? { correct_answers: previous.correct_answers, duration_ms: previous.duration_ms ?? 0 } : null;
      return NextResponse.json({ success: true, isCorrect, correctOption, timedOut, isFinished: true,
        correctCount: session.correctAnswers, incorrectCount: session.incorrectAnswers, duration_ms: completed.duration_ms || 0,
        previousBest, isNewRecord: beatsRecord({ correct_answers: session.correctAnswers, duration_ms: completed.duration_ms || 0 }, previousBest),
        personalBest: personalBest ? { correct_answers: personalBest.correct_answers, duration_ms: personalBest.duration_ms } : null,
        rankPosition: leaderboard.find(e => e.user_id === user.id)?.rank_position || null });
    }
    if (timeLimit && answers.length) session.upcomingQuestions = fillTimeQuestionBuffer(session.upcomingQuestions ?? [], chars, words, targetModuleId);
    // Empty batches only synchronize the clock if the client expired a little early.
    if (answers.length) {
      const updated = await activeChallenges.commitChallenge(session, previousQuestionId, false);
      if (!updated) return NextResponse.json({ error: 'Resposta já processada.' }, { status: 409 });
    }
    return NextResponse.json({ success: true, isCorrect, correctOption, isFinished: false,
      nextQuestion: toCompetitiveQuestion(session.currentQuestion), upcomingQuestions: session.upcomingQuestions?.map(toCompetitiveQuestion),
      remainingTimeMs: timeLimit ? Math.max(0, session.startedAt + timeLimit - Date.now()) : null,
      correctCount: session.correctAnswers, incorrectCount: session.incorrectAnswers });
  } catch (error: unknown) {
    console.error('Answer challenge error:', error);
    return requestErrorResponse(error, 'Erro ao processar resposta do desafio.');
  }
}

export const POST=observeRoute('challenge.answer',handlePOST);
