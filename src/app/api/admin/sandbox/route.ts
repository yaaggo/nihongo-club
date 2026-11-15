import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import { isAdministrator } from '@/lib/auth/admin';
import { getContent } from '@/lib/content/repository';
import { QUESTION_DIFFICULTY, type QuestionKind } from '@/lib/exercises/difficulty';
import { generateExerciseQuestions, getCumulativeCharacters, getCumulativeWords, toClientQuestion } from '@/lib/exercises/generator';
import { describeAnswer } from '@/lib/exercises/describe-answer';
import { generateRuleQuestions } from '@/lib/exercises/rules';
import { isRuleModule, ruleFor } from '@/lib/content/regras';

const shuffled = <T,>(items: T[]) => items.map(item => ({ item, order: Math.random() })).sort((a, b) => a.order - b.order).map(entry => entry.item);

/**
 * Laboratório do admin: gera uma instância real e aleatória do tipo escolhido, com conteúdo de qualquer assunto do app
 * (ou do assunto escolhido). A mesma pergunta que o aluno veria, mais a resposta para conferência.
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user || !isAdministrator(user)) return NextResponse.json({ error: 'Acesso restrito ao administrador' }, { status: 403 });
  let body: { kind?: string; moduleId?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'Pedido inválido.' }, { status: 400 }); }
  if (!body.kind || !(body.kind in QUESTION_DIFFICULTY)) return NextResponse.json({ error: 'Tipo de exercício inválido.' }, { status: 400 });
  const kind = body.kind as QuestionKind;

  const content = await getContent();
  const withContent = (id: string) => isRuleModule(id) || content.CHARACTERS.some(character => character.module_id === id);
  const chosen = body.moduleId && body.moduleId !== 'random' ? content.MODULES.find(item => item.id === body.moduleId) : undefined;
  if (body.moduleId && body.moduleId !== 'random' && !chosen) return NextResponse.json({ error: 'Assunto inexistente.' }, { status: 400 });
  // "Aleatório" sorteia entre os assuntos publicados; se o tipo não couber num deles, tenta outro.
  const pool = chosen ? [chosen] : shuffled(content.MODULES.filter(item => item.is_available && withContent(item.id)));

  for (const subject of pool) {
    try {
      // Módulos de regra de leitura têm gerador próprio (e os tipos de questão de regra só existem neles).
      const rule = ruleFor(subject.id);
      const [question] = rule
        ? generateRuleQuestions(rule, 'desafio-final', 1, getCumulativeCharacters(subject.id, content), getCumulativeWords(subject.id, content), kind)
        : generateExerciseQuestions('mixed', 1, getCumulativeCharacters(subject.id, content), getCumulativeWords(subject.id, content),
          { profile: 'progressive', currentModuleId: subject.id, modules: content.MODULES, onlyKind: kind });
      if (!question) continue;
      const stage = content.STAGES.find(item => item.id === subject.stage_id);
      return NextResponse.json({
        question: toClientQuestion(question), kind, difficulty: QUESTION_DIFFICULTY[kind], answer: describeAnswer(question),
        module: { id: subject.id, title: subject.title, stage: stage?.title ?? '' },
      });
    } catch { /* este assunto não tem conteúdo suficiente para o tipo; tenta o próximo */ }
  }
  return NextResponse.json({ error: chosen ? 'Este assunto não tem conteúdo suficiente para este tipo de exercício.' : 'Nenhum assunto tem conteúdo suficiente para este tipo de exercício.' }, { status: 422 });
}
