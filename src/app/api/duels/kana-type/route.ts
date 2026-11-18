import { getCurrentUser } from '@/lib/auth/get-user';
import { takeRateLimit } from '@/lib/auth/rate-limit';
import { readJson, RequestError, requestErrorResponse } from '@/lib/http/request';
import { getKanaTypeResult, kanaTypeConfig, kanaTypeId, listKanaTypeResults, readKanaTypeResult, saveKanaTypeResult } from '@/lib/duels/kana-type-storage';

const headers = { 'Cache-Control': 'private, no-store' };

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) throw new RequestError('Entre para ver seu histórico.', 401);
    const params = new URL(request.url).searchParams;
    const id = params.get('id');
    if (id !== null) {
      const saved = await getKanaTypeResult(user.id, kanaTypeId(id));
      if (!saved) throw new RequestError('Treino não encontrado.', 404);
      return Response.json(saved, { headers });
    }
    const goal = params.get('goal');
    const config = kanaTypeConfig(params.get('script'), params.get('mode'), goal === 'all' ? goal : Number(goal));
    const offset = Number(params.get('offset') ?? 0);
    if (!Number.isSafeInteger(offset) || offset < 0) throw new RequestError('Página inválida.');
    return Response.json(await listKanaTypeResults(user.id, config, offset), { headers });
  } catch (error) {
    return requestErrorResponse(error, 'Não foi possível carregar seu histórico.');
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) throw new RequestError('Entre para salvar seu treino.', 401);
    const body = await readJson(request, 1_048_576);
    const result = readKanaTypeResult(body.result);
    const id = kanaTypeId(body.id);
    await takeRateLimit('kana-type:save', user.id, 90, 60);
    return Response.json(await saveKanaTypeResult(user.id, id, result), { headers });
  } catch (error) {
    return requestErrorResponse(error, 'Não foi possível salvar seu treino.');
  }
}
