import { isAdministrator } from "@/lib/auth/admin";
import { getCurrentUser } from "@/lib/auth/get-user";
import { getContent } from "@/lib/content/repository";
import { localDb, supabase } from "@/lib/db";
import { readAllPages } from "@/lib/db/pages";
import { NextResponse } from "next/server";

type Row = {
  user_id: string;
  module_id: string;
  character_id: string;
  phase: string;
  svg: string;
  stroke_count: number;
  updated_at?: string;
};
const PAGE_SIZE = 24;
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user || !isAdministrator(user))
    return NextResponse.json(
      { error: "Acesso restrito ao administrador" },
      { status: 403 },
    );
  try {
    const params = new URL(request.url).searchParams;
    const person = params.get("person") || "";
    const character = params.get("character") || "";
    const phase = params.get("phase") || "";
    const page = Math.min(
      10000,
      Math.max(0, Number.parseInt(params.get("page") || "0", 10) || 0),
    );
    if (phase && !["trace", "copy", "memory"].includes(phase))
      return NextResponse.json({ error: "Fase inválida." }, { status: 400 });
    const [content, profiles] = await Promise.all([
      getContent(),
      supabase
        ? readAllPages<{ id: string; username: string; display_name: string }>(
            (from, to) =>
              supabase!
                .from("profiles")
                .select("id,username,display_name")
                .order("id")
                .range(from, to),
          )
        : Promise.resolve([...localDb.profiles.values()]),
    ]);
    const people = profiles.filter((p) => !isAdministrator(p));
    const allowed = new Set(people.map((p) => p.id));
    let rows: Row[];
    if (supabase) {
      let query = supabase
        .from("writing_drawings")
        .select(
          "user_id,module_id,character_id,phase,svg,stroke_count,updated_at",
        )
        .in("user_id", [...allowed])
        .order("user_id")
        .order("module_id")
        .order("character_id")
        .order("phase");
      if (person) query = query.eq("user_id", person);
      if (character) query = query.eq("character_id", character);
      if (phase) query = query.eq("phase", phase);
      const { data, error } = allowed.size
        ? await query.range(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE)
        : { data: [], error: null };
      if (error) throw error;
      rows = data as Row[];
    } else
      rows = [...localDb.writingDrawings.entries()]
        .map(([key, drawing]) => {
          const [user_id, module_id] = key.split("|");
          return { user_id, module_id, ...drawing };
        })
        .filter(
          (row) =>
            allowed.has(row.user_id) &&
            (!person || row.user_id === person) &&
            (!character || row.character_id === character) &&
            (!phase || row.phase === phase),
        )
        .sort((a, b) =>
          `${a.user_id}|${a.module_id}|${a.character_id}|${a.phase}`.localeCompare(
            `${b.user_id}|${b.module_id}|${b.character_id}|${b.phase}`,
          ),
        )
        .slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE + 1);
    const peopleMap = new Map(people.map((p) => [p.id, p]));
    const characters = new Map(content.CHARACTERS.map((c) => [c.id, c]));
    const drawings = rows.slice(0, PAGE_SIZE).flatMap((row) => {
      const person = peopleMap.get(row.user_id);
      const c = characters.get(row.character_id);
      return person && c
        ? [
            {
              ...row,
              username: person.username,
              display_name: person.display_name,
              kana: c.japanese_character,
              romaji: c.romaji,
            },
          ]
        : [];
    });
    return NextResponse.json({
      drawings,
      hasMore: rows.length > PAGE_SIZE,
      people,
      characters: content.CHARACTERS.map((c) => ({
        id: c.id,
        kana: c.japanese_character,
        romaji: c.romaji,
      })),
    });
  } catch {
    return NextResponse.json(
      { error: "Não foi possível carregar os desenhos." },
      { status: 500 },
    );
  }
}
