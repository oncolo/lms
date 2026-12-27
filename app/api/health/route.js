import { jsonResponse } from '@/lib/security';

export async function GET() {
  return jsonResponse({
    status: 'ok',
    service: 'universal-lms',
    timestamp: new Date().toISOString(),
  });
}
