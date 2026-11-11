// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({
  user: "admin",
  create: vi.fn(),
  update: vi.fn(),
}));
vi.mock("@/lib/auth/get-user", () => ({
  getCurrentUser: async () => ({ username: state.user }),
}));
vi.mock("@/lib/content/repository", () => ({
  createWord: state.create,
  updateWord: state.update,
  deleteWord: vi.fn(),
}));
import { POST, PUT } from "../route";
const example = {
  japanese: "あい",
  romaji: "ai",
  translation: "amor",
  tip: "dica",
  vocabulary: [{ text: "あい", meaning: "amor" }],
};
const request = (method: string, body: unknown) =>
  new Request("http://localhost/api/admin/words", {
    method,
    body: JSON.stringify(body),
  });
beforeEach(() => {
  state.user = "admin";
  state.create.mockReset().mockResolvedValue({ id: "new" });
  state.update.mockReset().mockResolvedValue({ id: "w" });
});
it("autoriza apenas admin e preserva kanji e exemplo ao criar e editar", async () => {
  const word = {
    module_id: "m",
    kana: "あい",
    romaji: "ai",
    meaning: "amor",
    kanji: "愛",
    example,
  };
  expect((await POST(request("POST", word))).status).toBe(200);
  expect(state.create).toHaveBeenCalledWith(
    expect.objectContaining({ kanji: "愛", example }),
  );
  expect((await PUT(request("PUT", { id: "w", example: null }))).status).toBe(
    200,
  );
  expect(state.update).toHaveBeenCalledWith(
    "w",
    expect.objectContaining({ example: null }),
  );
  state.user = "aluno";
  expect((await POST(request("POST", word))).status).toBe(403);
});
it("recusa exemplo vazio, longo ou com vocabulário inválido", async () => {
  const word = { module_id: "m", kana: "あい", romaji: "ai", meaning: "amor" };
  for (const invalid of [
    { ...example, vocabulary: [] },
    { ...example, tip: "x".repeat(1001) },
    { ...example, vocabulary: Array(31).fill(example.vocabulary[0]) },
  ]) {
    expect(
      (await POST(request("POST", { ...word, example: invalid }))).status,
    ).toBe(400);
  }
  expect(state.create).not.toHaveBeenCalled();
});
