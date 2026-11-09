import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import { getEloState } from '@/lib/reviews/service';

const headers = { 'Cache-Control': 'no-store' };
/** Quantas revisões já venceram e continuam sem aprovação? Alimenta a bolinha vermelha de "Aprender" na barra superior. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ due: 0 }, { status: 401, headers });
  try {
    const state = await getEloState(user.id);
    const now = Date.parse(state.as_of);
    return NextResponse.json({ due: state.reviews.filter((review) => Date.parse(review.due_at) <= now).length }, { headers });
  } catch { return NextResponse.json({ due: 0 }, { headers }); }
}
