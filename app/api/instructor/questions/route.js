import { all, put } from '@/lib/db';
import { apiUser, hasRole } from '@/lib/auth';
import { auditLog, getClientIp, jsonResponse } from '@/lib/security';

export async function GET(req) {
  const u = await apiUser();
  if (!u) return jsonResponse({ error: 'Authentication required' }, 401);
  if (!hasRole(u, 'instructor')) return jsonResponse({ error: 'Instructor role required' }, 403);

  const { searchParams } = new URL(req.url);
  const scope = searchParams.get('scope') || '';
  const list = scope ? await all('question', { scope }) : await all('question');
  return jsonResponse({ questions: list, count: list.length });
}

export async function POST(req) {
  const u = await apiUser();
  if (!u) return jsonResponse({ error: 'Authentication required' }, 401);
  if (!hasRole(u, 'instructor')) return jsonResponse({ error: 'Instructor role required' }, 403);

  const body = await req.json().catch(() => null);
  const scope = String(body?.scope ?? '').trim();
  const text = String(body?.text ?? '').trim();
  const options = Array.isArray(body?.options)
    ? body.options.map((s) => String(s).trim()).filter(Boolean)
    : [];
  const answer = Number(body?.answer);

  if (!scope || !text || options.length < 2 || !Number.isInteger(answer) || !options[answer]) {
    return jsonResponse(
      { error: 'Valid scope, text, options (min 2), and 0-based answer index are required' },
      400
    );
  }

  const question = await put('question', {
    scope,
    text,
    options,
    answer,
    createdBy: u.id,
    createdAt: new Date().toISOString(),
  });

  await auditLog({
    action: 'question.create',
    actorId: u.id,
    actorRole: u.role,
    targetType: 'question',
    targetId: question.id,
    ip: getClientIp(req),
    meta: { scope },
  });

  return jsonResponse({ question }, 201);
}
