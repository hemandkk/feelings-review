import { requireRequestPermission } from '@/dal/auth.dal';
import { focusRequestSchema } from '@/features/focus/schemas';
import { planFocus } from '@/features/focus/server/focus.service';
import { assertSameOrigin } from '@/lib/http/origin';
import { jsonNoStore, readJson, toErrorResponse } from '@/lib/http/responses';

export const maxDuration = 10;

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await requireRequestPermission(request, 'focus:use');
    const body = focusRequestSchema.parse(await readJson(request));
    const plan = planFocus(body);

    return jsonNoStore({ plan, persisted: false });
  } catch (error) {
    return toErrorResponse(error);
  }
}
