import { COMBO_SUB_REWARDS, DAKUTEN_FAMILY_REWARDS, KANA_REWARDS } from '@/lib/ranking/config';
import { comboSubGroup } from './combinacoes';
import { dakutenFamilyGroup } from './dakuten';
import { ruleFor } from '@/lib/content/regras';

/** RP de cada etapa do módulo (os submódulos de Dakuten e Combinações e os módulos de regra têm tabelas próprias). */
export function stepRewardsFor(moduleId: string): Record<string, number> {
  const rule = ruleFor(moduleId);
  if (rule) return rule.rewards;
  if (dakutenFamilyGroup(moduleId)) return DAKUTEN_FAMILY_REWARDS;
  if (comboSubGroup(moduleId)) return COMBO_SUB_REWARDS;
  return KANA_REWARDS;
}
