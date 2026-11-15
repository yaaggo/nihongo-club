import type { Module, Word } from '@/types';

// Editorial usefulness for the existing beginner vocabulary, not corpus statistics.
// References and maintenance rules: docs/DIFFICULTY.md.
const EVERYDAY = new Set(['いえ','うえ','いい','あう','きく','ここ','かく','かお','えき','こえ','あかい','おおきい','あさ','あし','いす','かさ','しお','すき','そこ','すこし','おいしい',
  // Revisão de 15/11/2026 (Linha H em diante): cumprimentos, números, tempo e pessoas.
  'はい','はなす','はは','ひとつ','ふたつ','いま','なまえ','あめ','さむい','へや','よる','ある','わたし','わかる','すみません','みんな','せんせい','ありがとう','すぐ','ともだち','ことば','たべもの']);
const SPECIALIZED = new Set(['おい','こけ','すす']);

export function wordUsefulness(word: Word): number {
  return EVERYDAY.has(word.kana) ? 4 : SPECIALIZED.has(word.kana) ? 1 : 2;
}

/** Weighted bags preserve variety, give useful words more turns and avoid consecutive repeats. */
export function makeWeightedDrawer<T>(items: T[], weight: (item: T) => number = () => 1): () => T {
  if (!items.length) throw new Error('Não há conteúdo para sortear.');
  let bag: T[] = [];
  let last: T | undefined;
  return () => {
    if (!bag.length) bag = items.flatMap((item) => Array(Math.max(1, Math.round(weight(item)))).fill(item));
    const candidates = bag.map((item, index) => ({ item, index })).filter(({ item }) => item !== last);
    const pool = candidates.length ? candidates : bag.map((item, index) => ({ item, index }));
    const selected = pool[Math.floor(Math.random() * pool.length)];
    bag.splice(selected.index, 1);
    last = selected.item;
    return last;
  };
}

/** Module quotas prevent large old vocabularies from drowning out recently learned material. */
export function makeRecentDrawer<T extends { module_id: string }>(
  items: T[], count: number, currentModuleId: string, modules: Module[], itemWeight?: (item: T) => number,
): () => T {
  if (!items.length) throw new Error('Não há conteúdo para sortear.');
  const current = modules.find((m) => m.id === currentModuleId);
  const ids = new Set(items.map((item) => item.module_id));
  const previous = modules.filter((m) => ids.has(m.id) && m.stage_id === current?.stage_id && m.order_index < current.order_index)
    .sort((a,b) => b.order_index - a.order_index);
  const groups = [
    { ids: [currentModuleId], weight: 50 },
    { ids: previous.slice(0,1).map((m) => m.id), weight: 20 },
    { ids: previous.slice(1,2).map((m) => m.id), weight: 10 },
    { ids: previous.slice(2).map((m) => m.id), weight: 20 },
  ].map((group) => ({ ...group, ids: group.ids.filter((id) => ids.has(id)) })).filter((group) => group.ids.length);
  if (!groups.length) return makeWeightedDrawer(items, itemWeight);
  const total = groups.reduce((sum,g) => sum+g.weight,0);
  // Largest remainders: each round has the intended split rather than relying on lucky random draws.
  const quotas = groups.map((group) => {
    const exact = Math.max(1,count)*group.weight/total;
    return { ...group, count: Math.floor(exact), remainder: exact % 1, tie: Math.random() };
  });
  let remaining = Math.max(1,count)-quotas.reduce((sum,g) => sum+g.count,0);
  for (const group of [...quotas].sort((a,b) => b.remainder-a.remainder || a.tie-b.tie)) {
    if (remaining-- > 0) group.count++;
  }
  const drawers = new Map([...ids].map((id) => [id,makeWeightedDrawer(items.filter((item) => item.module_id===id),itemWeight)]));
  const groupDrawers = quotas.map((group) => ({ count: group.count, draw: makeWeightedDrawer(group.ids) }));
  let schedule: number[] = [];
  return () => {
    if (!schedule.length) schedule = groupDrawers.flatMap((g,index) => Array(g.count).fill(index));
    const index = Math.floor(Math.random()*schedule.length);
    const [group] = schedule.splice(index,1);
    return drawers.get(groupDrawers[group].draw())!();
  };
}
