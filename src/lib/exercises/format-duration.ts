export function formatSeconds(ms: number | null) {
  return ms === null ? '—' : `${(ms / 1000).toFixed(2)}s`;
}
