/** The same constraints apply to the editor, API and repository. */
export function validWordExample(value: unknown): boolean {
  if (value === undefined || value === null) return true;
  if (typeof value !== "object" || Array.isArray(value)) return false;
  const example = value as Record<string, unknown>;
  if (
    ["japanese", "romaji", "translation", "tip"].some(
      (field) =>
        typeof example[field] !== "string" ||
        !(example[field] as string).trim() ||
        (example[field] as string).length > 1000,
    )
  )
    return false;
  if (
    !Array.isArray(example.vocabulary) ||
    example.vocabulary.length < 1 ||
    example.vocabulary.length > 30
  )
    return false;
  return example.vocabulary.every((entry: unknown) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry))
      return false;
    const item = entry as Record<string, unknown>;
    return (
      typeof item.text === "string" &&
      !!item.text.trim() &&
      typeof item.meaning === "string" &&
      !!item.meaning.trim()
    );
  });
}
