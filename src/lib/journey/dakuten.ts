export const DAKUTEN_MODULE_ID = 'hiragana-dakuten';
export const DAKUTEN_GROUPS = [
  { id:'g', key:'daku_learn_g', title:'Linha G', base:'か き く け こ', kana:'が ぎ ぐ げ ご', description:'A linha K recebe dakuten e passa a ter som de G.' },
  { id:'z', key:'daku_learn_z', title:'Linha Z', base:'さ し す せ そ', kana:'ざ じ ず ぜ ぞ', description:'A linha S recebe dakuten, incluindo os sons ji e zu.' },
  { id:'d', key:'daku_learn_d', title:'Linha D', base:'た ち つ て と', kana:'だ ぢ づ で ど', description:'A linha T recebe dakuten; ぢ e づ têm leituras especiais.' },
  { id:'b', key:'daku_learn_b', title:'Linha B', base:'は ひ ふ へ ほ', kana:'ば び ぶ べ ぼ', description:'A linha H recebe dakuten e passa a ter som de B.' },
  { id:'p', key:'daku_learn_p', title:'Linha P', base:'は ひ ふ へ ほ', kana:'ぱ ぴ ぷ ぺ ぽ', description:'A linha H recebe handakuten e passa a ter som de P.' },
] as const;
export type DakutenGroupId = typeof DAKUTEN_GROUPS[number]['id'];
export function dakutenGroup(id: string) { return DAKUTEN_GROUPS.find(group => group.id === id); }
export function dakutenGroupAvailable(id: string, stored: readonly string[], admin = false) {
  const index = DAKUTEN_GROUPS.findIndex(group => group.id === id);
  return index >= 0 && (admin || stored.includes('learn') || DAKUTEN_GROUPS.slice(0,index).every(group => stored.includes(group.key)));
}

/** Cada família é um submódulo independente: hiragana-dakuten-g, -z, -d, -b e -p. */
export const DAKUTEN_FAMILY_PREFIX = 'hiragana-dakuten-';
export function dakutenFamilyModuleId(group: DakutenGroupId): string { return `${DAKUTEN_FAMILY_PREFIX}${group}`; }
export function dakutenFamilyGroup(moduleId: string) {
  return moduleId.startsWith(DAKUTEN_FAMILY_PREFIX) ? dakutenGroup(moduleId.slice(DAKUTEN_FAMILY_PREFIX.length)) : undefined;
}
/** Antes dos submódulos, as cinco famílias viviam em um módulo único, hoje oculto. */
export const LEGACY_DAKUTEN_ORDER_INDEX = 99;
