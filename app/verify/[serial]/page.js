import { redirect } from 'next/navigation';

export default async function VerifySerialRedirect({ params }) {
  const { serial } = await params;
  redirect(`/verify?serial=${encodeURIComponent(serial)}`);
}
