import { redirect } from 'next/navigation';

export default function CertificateIndexPage() {
  redirect('/verify');
}
