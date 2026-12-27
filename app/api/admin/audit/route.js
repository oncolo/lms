import { all } from '@/lib/db';
import { apiUser, hasRole } from '@/lib/auth';
import { jsonResponse } from '@/lib/security';

export async function GET(req) {
  const u = await apiUser();
  if (!u) return jsonResponse({ error: 'Authentication required' }, 401);
  if (!hasRole(u, 'super')) return jsonResponse({ error: 'Super Admin role required' }, 403);

  const { searchParams } = new URL(req.url);
  const limit = Math.min(200, Math.max(1, Number(searchParams.get('limit') || 50)));
  const action = searchParams.get('action') || '';

  let logs = await all('audit');
  if (action) logs = logs.filter((l) => l.action === action);
  logs.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));

  return jsonResponse({ logs: logs.slice(0, limit), total: logs.length });
}
