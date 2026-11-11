// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({ user: "admin", content: vi.fn() }));
vi.mock("@/lib/auth/get-user", () => ({
  getCurrentUser: async () => ({ username: state.user }),
}));
vi.mock("@/lib/content/repository", () => ({ getContent: state.content }));
import { localDb } from "@/lib/db";
import { GET } from "../route";
const request = (query = "") =>
  new Request(`http://localhost/api/admin/drawings?${query}`);
beforeEach(() => {
  state.user = "admin";
  state.content
    .mockReset()
    .mockResolvedValue({
      CHARACTERS: [{ id: "test-kana", japanese_character: "あ", romaji: "a" }],
    });
});
it("nega o acesso antes de consultar conteúdo", async () => {
  state.user = "aluno";
  expect((await GET(request())).status).toBe(403);
  expect(state.content).not.toHaveBeenCalled();
});
it("filtra antes de paginar e limita respostas a 24 desenhos", async () => {
  const now = "2026-01-01";
  localDb.profiles.set("draw-test", {
    id: "draw-test",
    username: "draw_test",
    display_name: "Teste",
    avatar_url: null,
    created_at: now,
    updated_at: now,
  });
  for (let i = 0; i < 30; i++)
    localDb.writingDrawings.set(`draw-test|m${i}|test-kana|trace`, {
      character_id: "test-kana",
      phase: "trace",
      svg: "<svg/>",
      stroke_count: 1,
    });
  localDb.writingDrawings.set("draw-test|z|test-kana|copy", {
    character_id: "test-kana",
    phase: "copy",
    svg: "<svg/>",
    stroke_count: 1,
  });
  try {
    const first = await (
      await GET(request("person=draw-test&phase=trace"))
    ).json();
    expect(first.drawings).toHaveLength(24);
    expect(first.hasMore).toBe(true);
    expect(
      first.drawings.every((d: { phase: string }) => d.phase === "trace"),
    ).toBe(true);
    const second = await (
      await GET(request("person=draw-test&phase=trace&page=1"))
    ).json();
    expect(second.drawings).toHaveLength(6);
    expect(second.hasMore).toBe(false);
    const copied = await (
      await GET(request("person=draw-test&phase=copy"))
    ).json();
    expect(copied.drawings).toHaveLength(1);
  } finally {
    localDb.profiles.delete("draw-test");
    for (const key of localDb.writingDrawings.keys())
      if (key.startsWith("draw-test|")) localDb.writingDrawings.delete(key);
  }
});
