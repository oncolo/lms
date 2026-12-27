import { signOut } from '@/lib/auth';
import { NextResponse } from 'next/server';

function safeTarget(req) {
  const to = new URL(req.url).searchParams.get('to') || '/';
  return to.startsWith('/') && !to.startsWith('//') ? to : '/';
}

export async function GET(req) {
  await signOut();
  return NextResponse.redirect(new URL(safeTarget(req), req.url));
}

export async function POST(req) {
  await signOut();
  return NextResponse.redirect(new URL(safeTarget(req), req.url));
}
