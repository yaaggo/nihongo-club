import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import { finishReview } from '@/lib/reviews/service';

export async function POST(request:Request) {
  const user=await getCurrentUser();
  if (!user) return NextResponse.json({error:'Não autorizado.'},{status:401});
  try {
    const body=await request.json();
    if (typeof body?.attemptId!=='string') return NextResponse.json({error:'Tentativa inválida.'},{status:400});
    const result=await finishReview(user.id,body.attemptId,body.answers);
    return NextResponse.json(result);
  } catch(error) { return NextResponse.json({error:error instanceof Error?error.message:'Não foi possível concluir a revisão.'},{status:400}); }
}
