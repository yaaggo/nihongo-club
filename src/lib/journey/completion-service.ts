import { getContent } from '@/lib/content/repository';
import { getCompletedSteps } from './service';
import { getPersistedJourneyConfig } from './config';
import { supabase } from '@/lib/db/client';
import { getProfileById, getUserById } from '@/lib/db';
import { isAdministrator } from '@/lib/auth/admin';
import { KANA_REWARDS, MODULE_COMPLETION_RP } from '@/lib/ranking/config';
import type { ActivityCompletion } from './completion';

async function readSnapshot(userId: string, moduleId: string) {
  const [content, config, done] = await Promise.all([getContent(), getPersistedJourneyConfig(moduleId), getCompletedSteps(userId, moduleId)]);
  const moduleItem = content.MODULES.find((item) => item.id === moduleId);
  const stage = content.STAGES.find((item) => item.id === moduleItem?.stage_id);
  if (!moduleItem || !stage) throw new Error('Módulo da conclusão não encontrado.');
  let events: { source_key: string; delta: number }[] = [];
  let rewards: { step: string; amount: number }[] = [];
  if (supabase) {
    const [ledger, activities] = await Promise.all([
      supabase.from('rp_events').select('source_key,delta').eq('user_id', userId).eq('component', 'fixed').eq('metadata->>module', moduleId),
      supabase.from('rp_activities').select('step,amount').eq('module_id', moduleId),
    ]);
    if (ledger.error || activities.error) throw new Error('Não foi possível consultar as recompensas.');
    events = ledger.data ?? [];
    rewards = activities.data ?? [];
  } else {
    const [user, profile] = await Promise.all([getUserById(userId), getProfileById(userId)]);
    const eligible = user && !isAdministrator(user) && profile?.role !== 'teacher' && moduleItem.is_available && stage.is_available && moduleItem.stage_id === 'hiragana';
    if (eligible) {
      rewards = Object.entries(KANA_REWARDS).map(([step, amount]) => ({ step, amount }));
      events = rewards.filter(({ step }) => done.has(step)).map(({ step, amount }) => ({ source_key: `activity:${moduleId}:${step}`, delta: amount }));
      if (rewards.every(({ step }) => done.has(step))) events.push({ source_key: `module:${moduleId}`, delta: MODULE_COMPLETION_RP });
    }
  }
  return { moduleItem, stage, config, done, events, rewards, character: content.CHARACTERS.filter((item) => item.module_id === moduleId).sort((a, b) => a.order_index - b.order_index)[0]?.japanese_character ?? '学' };
}

/** Presentation receipts never award RP or prevent an otherwise valid completion. */
export async function captureCompletion(userId: string, moduleId: string) {
  try { return await readSnapshot(userId, moduleId); }
  catch (error) { console.warn('Resumo de conclusão indisponível:', error); return null; }
}

export async function buildCompletion(userId: string, moduleId: string, stepKey: string, before: Awaited<ReturnType<typeof captureCompletion>>): Promise<ActivityCompletion | null> {
  if (!before) return null;
  const after = await captureCompletion(userId, moduleId);
  if (!after) return null;
  const priorEvents = new Set(before.events.map((event) => event.source_key));
  const earned = after.events.filter((event) => !priorEvents.has(event.source_key));
  const journeyHref = `/stage/${after.stage.slug}/module/${moduleId}`;
  const next = after.config.steps.find((step) => !after.done.has(step.key));
  const nextHref = !next ? journeyHref : next.exerciseId ? `/stage/${after.stage.slug}/exercise/${next.exerciseId}`
    : next.key === 'learn' ? `/stage/${after.stage.slug}/learn/${moduleId}`
    : next.key === 'writing' ? `${journeyHref}/write` : next.key === 'words' ? `${journeyHref}/words` : journeyHref;
  return {
    moduleTitle: after.moduleItem.title, stageTitle: after.stage.title, character: after.character, stepKey,
    steps: after.config.steps.map((step) => ({ key: step.key, title: step.title,
      reward: after.rewards.find((reward) => reward.step === step.key)?.amount ?? 0,
      wasCompleted: before.done.has(step.key), completed: after.done.has(step.key) })),
    awardedRp: earned.reduce((total, event) => total + event.delta, 0),
    moduleBonusRp: earned.filter((event) => event.source_key === `module:${moduleId}`).reduce((total, event) => total + event.delta, 0),
    nextHref, journeyHref,
  };
}
