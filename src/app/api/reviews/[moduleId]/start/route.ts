import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/get-user';
import { startReview } from '@/lib/reviews/service';
import { toClientQuestion } from '@/lib/exercises/generator';

export async function POST(_request:Request,{params}:{params:Promise<{moduleId:string}>}) {
  const user=await getCurrentUser();
  if (!user) return NextResponse.json({error:'Não autorizado.'},{status:401});
  try {
    const {moduleId}=await params;
    const attempt=await startReview(user.id,moduleId);
    return NextResponse.json({attemptId:attempt.id,mode:attempt.mode,questions:attempt.questions.map(toClientQuestion)});
  } catch(error) { return NextResponse.json({error:error instanceof Error?error.message:'Não foi possível iniciar a revisão.'},{status:409}); }
}
