import { redirect,notFound } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/get-user';
import { getContent } from '@/lib/content/repository';
import { getEloState } from '@/lib/reviews/service';
import { Navbar } from '@/components/ui/Navbar';
import { ReviewRunner } from '@/components/elo/ReviewRunner';

export default async function ReviewPage({params}:{params:Promise<{moduleId:string}>}) {
  const user=await getCurrentUser();if(!user)redirect('/login');
  const {moduleId}=await params;
  const [content,state]=await Promise.all([getContent(),getEloState(user.id)]);
  const moduleItem=content.MODULES.find((m)=>m.id===moduleId&&m.is_available);
  if(!moduleItem)notFound();
  const review=state.reviews.find((r)=>r.module_id===moduleId);
  if(!review||Date.parse(review.due_at)>Date.parse(state.as_of))redirect('/stage/hiragana');
  return <div className="min-h-screen"><Navbar user={user}/><ReviewRunner moduleId={moduleId} title={moduleItem.title}/></div>;
}
