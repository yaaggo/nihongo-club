// @vitest-environment node
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

const walk = (dir: string): string[] => readdirSync(dir).flatMap(name => {
  const path = join(dir, name);
  if (statSync(path).isDirectory()) return name === '__tests__' || name === 'node_modules' ? [] : walk(path);
  return name.endsWith('.tsx') ? [path] : [];
});
const posix = (path: string) => path.split(sep).join('/');

/**
 * Padrão obrigatório: toda tela de pergunta usa <QuestionStage> (instrução em destaque, selo ⇄, ícone da tarefa,
 * sem linha de título e sem rolagem). Montar o layout direto com <QuestionAnswer> quebra o padrão.
 * Exceções conhecidas e justificadas entram aqui, com o motivo.
 */
const EXCEPTIONS: Record<string, string> = {
  'src/components/exercises/QuestionStage.tsx': 'é o próprio padrão',
  'src/components/admin/QuestionSandboxView.tsx': 'laboratório do admin para testar formatos isolados',
  'src/components/duels/DuelArena.tsx': 'arena de duelo com layout, HUD e cronologia próprios (adoção do padrão pendente de validação visual)',
};

describe('padrão das telas de pergunta', () => {
  it('toda tela que mostra perguntas usa QuestionStage', () => {
    const offenders = walk('src')
      .filter(file => /<QuestionAnswer[\s>]/.test(readFileSync(file, 'utf8')))
      .map(posix)
      .filter(file => !(file in EXCEPTIONS));
    expect(offenders, `Use <QuestionStage> em vez de <QuestionAnswer> direto: ${offenders.join(', ')}`).toEqual([]);
  });

  it('as telas padrão usam QuestionStage', () => {
    for (const file of ['src/components/exercises/SpeedrunRunner.tsx', 'src/components/challenge/ChallengeRunner.tsx', 'src/components/elo/ReviewRunner.tsx', 'src/components/words/WordsTutorial.tsx']) {
      expect(readFileSync(file, 'utf8'), file).toContain('<QuestionStage');
    }
  });
});
