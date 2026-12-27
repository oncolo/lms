import { all, get } from '@/lib/db';
import { apiUser, hasRole } from '@/lib/auth';
import { jsonResponse } from '@/lib/security';

export async function GET() {
  const u = await apiUser();
  if (!u) return jsonResponse({ error: 'Authentication required' }, 401);

  const isStaff = hasRole(u, 'approver');
  const raw = isStaff ? await all('cert') : await all('cert', { uid: u.id });

  const certificates = await Promise.all(
    raw.map(async (c) => {
      const [holder, course] = await Promise.all([get('user', c.uid), get('course', c.course)]);
      return {
        id: c.id,
        serial: c.serial,
        holderName: holder?.name || '',
        courseId: c.course,
        courseTitle: course?.title || '',
        emiAccredited: Boolean(course?.emi),
        score: c.score,
        date: c.date,
        pdfUrl: `/certificate/${encodeURIComponent(c.serial)}`,
        verifyUrl: `/api/verify/${encodeURIComponent(c.serial)}`,
      };
    })
  );

  return jsonResponse({ certificates, count: certificates.length });
}
