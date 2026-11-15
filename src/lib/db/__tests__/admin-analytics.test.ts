// @vitest-environment node
import { expect, it } from "vitest";
import { getAdminDashboardData, localDb } from "../index";

it("conta apenas alunos e ordena tentativas reais sem inventar atividade", async () => {
  const now = "2026-01-01T00:00:00Z";
  const profile = (
    id: string,
    username: string,
    role: "student" | "teacher" = "student",
  ) =>
    localDb.profiles.set(id, {
      id,
      username,
      display_name: id,
      avatar_url: null,
      role,
      created_at: now,
      updated_at: now,
    });
  profile("analytics-student", "analytics_student");
  profile("analytics-empty", "analytics_empty");
  profile("analytics-teacher", "analytics_teacher", "teacher");
  profile("analytics-adm", "adm");
  const attempt = (
    id: string,
    user_id: string,
    started_at: string,
    result: "correct" | "incorrect" | "unfinished" = "correct",
  ) =>
    localDb.exerciseAttempts.set(id, {
      id,
      user_id,
      exercise_id: "hiragana-vogais-romaji",
      started_at,
      completed_at: result === "unfinished" ? null : started_at,
      duration_ms: result === "unfinished" ? null : 1000,
      correct_answers: result === "correct" ? 1 : 0,
      incorrect_answers: result === "incorrect" ? 1 : 0,
      is_completed: result !== "unfinished",
      status: result === "unfinished" ? "in_progress" : "completed",
    });
  attempt("analytics-new", "analytics-student", "2026-05-01T00:00:00Z");
  attempt(
    "analytics-old",
    "analytics-student",
    "2026-02-01T00:00:00Z",
    "incorrect",
  );
  attempt(
    "analytics-unfinished",
    "analytics-student",
    "2026-07-01T00:00:00Z",
    "unfinished",
  );
  attempt(
    "analytics-teacher-attempt",
    "analytics-teacher",
    "2026-06-01T00:00:00Z",
  );
  try {
    const data = await getAdminDashboardData();
    expect(data.students.map((s) => s.id)).not.toContain("analytics-teacher");
    expect(data.students.map((s) => s.id)).not.toContain("analytics-adm");
    expect(
      data.students.find((s) => s.id === "analytics-empty")?.lastActive,
    ).toBeNull();
    const student = data.students.find((s) => s.id === "analytics-student")!;
    expect(student.lastActive).toBe("2026-05-01T00:00:00Z");
    expect(student.totalAttempts).toBe(3);
    expect(student.completedAttempts).toBe(2);
    expect(student.accuracyPercent).toBe(50);
    expect(data.kpis.totalAttempts).toBe(3);
    expect(data.kpis.completedAttempts).toBe(2);
    expect(data.recentActivity.map((a) => a.id)).toEqual([
      "analytics-new",
      "analytics-old",
    ]);
    expect(student.attempts.map((a) => a.id)).toEqual([
      "analytics-new",
      "analytics-old",
    ]);
    expect(data.errorAnalysis).not.toHaveProperty("trickyCharacters");
  } finally {
    [
      "analytics-student",
      "analytics-empty",
      "analytics-teacher",
      "analytics-adm",
    ].forEach((id) => localDb.profiles.delete(id));
    [
      "analytics-new",
      "analytics-old",
      "analytics-teacher-attempt",
      "analytics-unfinished",
    ].forEach((id) => localDb.exerciseAttempts.delete(id));
  }
});
