/** Combinações são divididas em 11 submódulos de três sons: hiragana-combinacoes-ky, -sh, -ch… */
export const COMBO_GROUPS = [
  { id: 'ky', label: 'KY', base: 'き', baseRomaji: 'ki', kana: 'きゃ きゅ きょ', romaji: 'kya kyu kyo' },
  { id: 'sh', label: 'SH', base: 'し', baseRomaji: 'shi', kana: 'しゃ しゅ しょ', romaji: 'sha shu sho' },
  { id: 'ch', label: 'CH', base: 'ち', baseRomaji: 'chi', kana: 'ちゃ ちゅ ちょ', romaji: 'cha chu cho' },
  { id: 'ny', label: 'NY', base: 'に', baseRomaji: 'ni', kana: 'にゃ にゅ にょ', romaji: 'nya nyu nyo' },
  { id: 'hy', label: 'HY', base: 'ひ', baseRomaji: 'hi', kana: 'ひゃ ひゅ ひょ', romaji: 'hya hyu hyo' },
  { id: 'my', label: 'MY', base: 'み', baseRomaji: 'mi', kana: 'みゃ みゅ みょ', romaji: 'mya myu myo' },
  { id: 'ry', label: 'RY', base: 'り', baseRomaji: 'ri', kana: 'りゃ りゅ りょ', romaji: 'rya ryu ryo' },
  { id: 'gy', label: 'GY', base: 'ぎ', baseRomaji: 'gi', kana: 'ぎゃ ぎゅ ぎょ', romaji: 'gya gyu gyo' },
  { id: 'j', label: 'J', base: 'じ', baseRomaji: 'ji', kana: 'じゃ じゅ じょ', romaji: 'ja ju jo' },
  { id: 'by', label: 'BY', base: 'び', baseRomaji: 'bi', kana: 'びゃ びゅ びょ', romaji: 'bya byu byo' },
  { id: 'py', label: 'PY', base: 'ぴ', baseRomaji: 'pi', kana: 'ぴゃ ぴゅ ぴょ', romaji: 'pya pyu pyo' },
] as const;
export type ComboGroupId = typeof COMBO_GROUPS[number]['id'];

export const COMBO_LEGACY_MODULE_ID = 'hiragana-combinacoes';
export const COMBO_SUB_PREFIX = 'hiragana-combinacoes-';
/** O módulo único antigo fica oculto depois do de Dakuten (99); a ordem máxima aceita pelo painel é 100. */
export const COMBO_LEGACY_ORDER_INDEX = 100;

export function comboGroup(id: string) { return COMBO_GROUPS.find(group => group.id === id); }
export function comboSubModuleId(group: ComboGroupId): string { return `${COMBO_SUB_PREFIX}${group}`; }
export function comboSubGroup(moduleId: string) {
  return moduleId.startsWith(COMBO_SUB_PREFIX) ? comboGroup(moduleId.slice(COMBO_SUB_PREFIX.length)) : undefined;
}
