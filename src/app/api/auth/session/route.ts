import { getCurrentUserProfile } from '@/dal/user.dal';
import { readRequestSession } from '@/lib/auth/session';
import { jsonError, jsonNoStore, toErrorResponse } from '@/lib/http/responses';

export async function GET(request: Request) {
  try {
    const session = await readRequestSession(request);

    if (!session) {
      return jsonError('Sign in to continue.', 401, 'unauthenticated');
    }

    return jsonNoStore({ user: getCurrentUserProfile(session) });
  } catch (error) {
    return toErrorResponse(error);
  }
}
