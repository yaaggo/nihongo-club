/**
 * Tempo de estudo: leve e difícil de inflar.
 *
 * O navegador mede só o tempo em que a pessoa está de fato com a aba aberta e mexendo (`StudyClock`) e envia o total
 * a cada minuto junto da presença (uma única requisição). O servidor nunca confia no número: limita o crédito ao
 * tempo real que passou desde o último envio (`creditedSeconds`, espelhado na função SQL `record_study_time`).
 */
export const STUDY_IDLE_MS = 90_000;
export const STUDY_MAX_REPORT_SECONDS = 125;
export const STUDY_FIRST_REPORT_SECONDS = 60;
const SLACK_SECONDS = 2;

/** Quanto do que o navegador relatou o servidor aceita. `gapSeconds` = tempo desde o último envio (null = primeiro). */
export function creditedSeconds(reported: unknown, gapSeconds: number | null): number {
  const value = typeof reported === 'number' && Number.isFinite(reported) ? Math.floor(reported) : 0;
  const capped = Math.min(Math.max(value, 0), STUDY_MAX_REPORT_SECONDS);
  if (gapSeconds === null) return Math.min(capped, STUDY_FIRST_REPORT_SECONDS);
  return Math.min(capped, Math.max(0, Math.ceil(gapSeconds) + SLACK_SECONDS));
}

/** "0 min", "45 min", "3h 05min". */
export function formatStudyTime(totalSeconds: number): string {
  const minutes = Math.floor(Math.max(0, totalSeconds) / 60);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60), rest = minutes % 60;
  return rest ? `${hours}h ${String(rest).padStart(2, '0')}min` : `${hours}h`;
}

/**
 * Cronômetro de atividade: conta o tempo com a aba visível desde o último gesto (toque, tecla, mouse, rolagem) e para
 * sozinho depois de `STUDY_IDLE_MS` sem nenhum gesto. Sem timers: tudo é calculado quando algo acontece ou na hora de enviar.
 */
export class StudyClock {
  private accumulatedMs = 0;
  private mark: number | null = null;
  private idleAt = 0;
  private visible: boolean;
  constructor(visible = true, private readonly idleMs = STUDY_IDLE_MS) { this.visible = visible; }

  private settle(now: number) {
    if (this.mark === null) return;
    const end = Math.min(now, this.idleAt);
    if (end > this.mark) this.accumulatedMs += end - this.mark;
    this.mark = this.visible && now < this.idleAt ? now : null;
  }
  /** Qualquer gesto da pessoa. */
  input(now: number) {
    this.settle(now);
    this.idleAt = now + this.idleMs;
    if (this.visible && this.mark === null) this.mark = now;
  }
  setVisible(visible: boolean, now: number) {
    this.settle(now);
    this.visible = visible;
    // Voltar para a aba conta como gesto; sair dela apenas para a contagem.
    if (visible) this.input(now); else this.mark = null;
  }
  /** Segundos acumulados desde a última coleta (e zera). */
  take(now: number): number {
    this.settle(now);
    const seconds = Math.min(Math.round(this.accumulatedMs / 1000), STUDY_MAX_REPORT_SECONDS);
    this.accumulatedMs = 0;
    return seconds;
  }
}
