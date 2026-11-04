import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { ActivityCelebration } from '../ActivityCelebration';
import type { ActivityCompletion } from '@/lib/journey/completion';

afterEach(cleanup);
const receipt: ActivityCompletion = {
  moduleTitle: 'Linha K', stageTitle: 'Hiragana', character: 'か', stepKey: 'questions', awardedRp: 15, moduleBonusRp: 0,
  nextHref: '/write', journeyHref: '/journey', steps: [
    { key: 'learn', title: 'Introdução', reward: 5, wasCompleted: true, completed: true },
    { key: 'questions', title: 'Reconhecimento', reward: 15, wasCompleted: false, completed: true },
    { key: 'writing', title: 'Escrita', reward: 20, wasCompleted: false, completed: false },
  ],
};
describe('Activity celebration', () => {
  it('shows the module character, confirmed RP and actual before/after progress', () => {
    render(<ActivityCelebration completion={receipt} activityTitle="Reconhecimento" journeyHref="/journey"/>);
    expect(screen.getByLabelText('Emblema do módulo: か')).toBeDefined();
    expect(screen.getByLabelText('15 RP recebidos')).toBeDefined();
    const progress = screen.getByRole('progressbar');
    expect(progress.getAttribute('aria-valuenow')).toBe('2');
    expect(parseFloat(progress.style.getPropertyValue('--progress-before'))).toBeCloseTo(100 / 3);
    expect(screen.getByText('Reconhecimento', { selector: '.completion-node-title' }).parentElement?.className).toContain('is-new');
    expect(screen.getByRole('link', { name: 'Continuar' }).getAttribute('href')).toBe('/write');
    expect(screen.getByRole('link', { name: /^Voltar$/ }).getAttribute('href')).toBe('/journey');
    expect(screen.queryByRole('button', { name: 'Refazer' })).toBeNull();
  });
  it('does not celebrate new RP or new progress when replaying a completed level', () => {
    render(<ActivityCelebration completion={{ ...receipt, awardedRp: 0, steps: receipt.steps.map((step) => ({ ...step, wasCompleted: step.completed })) }} activityTitle="Revisão" journeyHref="/journey"/>);
    expect(screen.getByText('Recompensa já recebida')).toBeDefined();
    expect(document.querySelector('.is-new')).toBeNull();
    expect(screen.getByLabelText('0 RP recebidos')).toBeDefined();
  });
});
