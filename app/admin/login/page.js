import { redirect } from 'next/navigation';

export default async function AdminLoginRedirect({ searchParams }) {
  const { e } = await searchParams;
  redirect(e ? `/admin?e=${encodeURIComponent(e)}` : '/admin');
}
