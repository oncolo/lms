import { need } from '@/lib/auth';
import { get } from '@/lib/db';
import { enrolled } from '@/lib/course';
import LiveRoom from './LiveRoom';

export const dynamic = 'force-dynamic';

export default async function MeetPage({ params }) {
  const { id } = await params;
  const u = await need();

  const lc = await get('live_class', id);
  if (!lc) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#0b1c47', color: '#fff' }}>
        <div style={{ textAlign: 'center' }}>
          <h2 style={{ margin: '0 0 8px' }}>Session not found</h2>
          <a href="/dashboard" style={{ color: '#93c5fd' }}>Back to Dashboard</a>
        </div>
      </div>
    );
  }

  const isStaff = ['super', 'instructor', 'approver'].includes(u.role);
  const isHost = ['super', 'instructor'].includes(u.role) || lc.hostId === u.id;
  const isEnrolled = isStaff || (await enrolled(u.id, lc.course));
  if (!isEnrolled) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#0b1c47', color: '#fff' }}>
        <div style={{ textAlign: 'center' }}>
          <h2 style={{ margin: '0 0 8px' }}>Access Denied</h2>
          <p style={{ color: '#94a3b8', margin: '0 0 16px' }}>You must be enrolled in this course to join.</p>
          <a href="/dashboard" style={{ color: '#93c5fd' }}>Back to Dashboard</a>
        </div>
      </div>
    );
  }

  const course = await get('course', lc.course);

  return (
    <LiveRoom
      session={{
        id: lc.id,
        course: lc.course,
        title: lc.title,
        status: lc.status || 'live',
        hostName: lc.hostName || 'Instructor',
        when: lc.when || '',
        note: lc.note || '',
      }}
      courseTitle={course?.title || 'Course'}
      user={{
        id: u.id,
        name: u.name || u.email || 'Participant',
        role: u.role,
      }}
      isHost={isHost}
    />
  );
}
