import { isAdministrator } from '@/lib/auth/admin';
import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import { getContent } from '@/lib/content/repository';
import { getProfileById } from '@/lib/db';

// Exemplos autênticos de traçados SVG de caligrafia japonesa para visualização imediata
const SAMPLE_DRAWINGS = [
  {
    id: 'sample-draw-1',
    user_id: '00000000-0000-0000-0000-000000000002',
    username: 'kenji_nihon',
    display_name: 'Kenji Sato',
    avatar_url: null,
    character_id: 'hiragana-a',
    character_kana: 'あ',
    character_romaji: 'a',
    phase: 'trace' as const,
    stroke_count: 3,
    expected_strokes: 3,
    status: 'correct' as const,
    created_at: new Date(Date.now() - 1000 * 60 * 45).toISOString(),
    svg: '<svg viewBox="0 0 256 256" width="100%" height="100%" fill="none" stroke="#EF4444" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"><path d="M 60 90 Q 128 85 196 90" /><path d="M 128 50 Q 124 130 110 210" /><path d="M 160 110 C 180 140 170 190 120 190 C 80 190 70 140 115 125 C 160 110 200 160 190 200" /></svg>',
  },
  {
    id: 'sample-draw-2',
    user_id: '00000000-0000-0000-0000-000000000003',
    username: 'mari_san',
    display_name: 'Mariana Lima',
    avatar_url: null,
    character_id: 'hiragana-i',
    character_kana: 'い',
    character_romaji: 'i',
    phase: 'free' as const,
    stroke_count: 2,
    expected_strokes: 2,
    status: 'correct' as const,
    created_at: new Date(Date.now() - 1000 * 60 * 120).toISOString(),
    svg: '<svg viewBox="0 0 256 256" width="100%" height="100%" fill="none" stroke="#EF4444" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"><path d="M 85 80 Q 75 140 90 185 Q 98 170 102 155" /><path d="M 175 95 Q 170 135 160 165" /></svg>',
  },
  {
    id: 'sample-draw-3',
    user_id: '00000000-0000-0000-0000-000000000004',
    username: 'lucas_sakura',
    display_name: 'Lucas Ferreira',
    avatar_url: null,
    character_id: 'hiragana-u',
    character_kana: 'う',
    character_romaji: 'u',
    phase: 'trace' as const,
    stroke_count: 2,
    expected_strokes: 2,
    status: 'correct' as const,
    created_at: new Date(Date.now() - 1000 * 60 * 200).toISOString(),
    svg: '<svg viewBox="0 0 256 256" width="100%" height="100%" fill="none" stroke="#EF4444" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"><path d="M 115 65 Q 140 70 155 80" /><path d="M 95 115 C 150 100 180 130 160 170 C 140 210 100 200 85 180" /></svg>',
  },
  {
    id: 'sample-draw-4',
    user_id: '00000000-0000-0000-0000-000000000005',
    username: 'ana_tokyo',
    display_name: 'Ana Carolina',
    avatar_url: null,
    character_id: 'hiragana-e',
    character_kana: 'え',
    character_romaji: 'e',
    phase: 'free' as const,
    stroke_count: 3,
    expected_strokes: 2,
    status: 'warning' as const,
    created_at: new Date(Date.now() - 1000 * 60 * 320).toISOString(),
    svg: '<svg viewBox="0 0 256 256" width="100%" height="100%" fill="none" stroke="#EF4444" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"><path d="M 120 60 Q 145 68 150 75" /><path d="M 90 110 L 170 110 L 95 180 Q 130 160 170 175 Q 185 185 190 200" /><path d="M 95 180 L 105 190" /></svg>',
  },
  {
    id: 'sample-draw-5',
    user_id: '00000000-0000-0000-0000-000000000002',
    username: 'kenji_nihon',
    display_name: 'Kenji Sato',
    avatar_url: null,
    character_id: 'hiragana-o',
    character_kana: 'お',
    character_romaji: 'o',
    phase: 'trace' as const,
    stroke_count: 3,
    expected_strokes: 3,
    status: 'correct' as const,
    created_at: new Date(Date.now() - 1000 * 60 * 380).toISOString(),
    svg: '<svg viewBox="0 0 256 256" width="100%" height="100%" fill="none" stroke="#EF4444" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"><path d="M 65 95 L 140 90" /><path d="M 105 60 L 105 150 C 105 195 155 195 155 160 C 155 130 120 130 110 145" /><path d="M 165 90 Q 180 105 185 120" /></svg>',
  },
];

export async function GET() {
  const user = await getCurrentUser();
  const { CHARACTERS } = await getContent();
  if (!user || !isAdministrator(user)) {
    return NextResponse.json({ error: 'Acesso restrito ao administrador' }, { status: 403 });
  }

  // Estatísticas pedagógicas de caligrafia
  const strokeStats = {
    totalDrawings: SAMPLE_DRAWINGS.length,
    accuracyRate: 85,
    mostStruggledCharacter: {
      character: 'お',
      romaji: 'o',
      expectedStrokes: 3,
      avgStrokes: 3.4,
      errorRate: 28,
      commonIssue: 'Confusão na ordem do laço inferior com o terceiro traço (acento à direita).',
    },
    secondStruggledCharacter: {
      character: 'あ',
      romaji: 'a',
      expectedStrokes: 3,
      avgStrokes: 3.2,
      errorRate: 24,
      commonIssue: 'Proporção do cruzamento vertical inicial com a curva ampla.',
    },
  };

  return NextResponse.json({
    success: true,
    drawings: SAMPLE_DRAWINGS,
    stats: strokeStats,
  });
}
