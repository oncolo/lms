import { redirect } from 'next/navigation';
import { need } from '@/lib/auth';
import LiveStudioClient from './LiveStudioClient';

export const dynamic = 'force-dynamic';

export default async function LiveStudioPage() {
  const u = await need('super', 'instructor', 'approver');
  if (!['super', 'instructor', 'approver'].includes(u.role)) {
    redirect('/dashboard');
  }
  return <LiveStudioClient user={{ id: u.id, name: u.name || u.email, role: u.role }} />;
}
