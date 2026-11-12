import { getCurrentUser } from '@/lib/auth/get-user';
import { getDashboardActivity } from '@/lib/profile/dashboard-activity-service';
import { RequestError, requestErrorResponse } from '@/lib/http/request';

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) throw new RequestError('Não autorizado.', 401);
    return Response.json(await getDashboardActivity(user.id), { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    return requestErrorResponse(error, 'Não foi possível carregar sua atividade.');
  }
}
