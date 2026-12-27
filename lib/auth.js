import {cookies} from 'next/headers';
import {redirect} from 'next/navigation';
import {randomBytes,scryptSync,timingSafeEqual} from 'node:crypto';
import {get,put,del} from './db.js';

export async function user(){
  const sid=(await cookies()).get('sid')?.value??'-';
  const s=await get('session',sid);
  return s&&s.exp>Date.now()?get('user',s.uid):null;
}
export async function apiUser(){
  return user();
}
export function hasRole(u,...roles){
  if(!u)return false;
  if(!roles.length)return true;
  return u.role==='super'||roles.includes(u.role);
}
export async function need(...roles){
  const u=await user();
  if(!u)redirect('/auth');
  if(roles.length&&u.role!=='super'&&!roles.includes(u.role))redirect('/dashboard');
  return u;
}
export const check=(p,h)=>{
  if(!h||!h.includes(':'))return false;
  const[s,k]=h.split(':');
  // support both old (N=2^17) and new (N=2^14) hashes by trying N=16384 first
  try{
    const a=Buffer.from(scryptSync(p,s,32,{N:16384}).toString('hex'));
    const b=Buffer.from(k);
    if(a.length===b.length&&timingSafeEqual(a,b))return true;
  }catch{}
  // fallback for old hashes with default N
  const a=Buffer.from(scryptSync(p,s,32).toString('hex'));
  const b=Buffer.from(k);
  return a.length===b.length&&timingSafeEqual(a,b);
};
export async function signIn(u){
  const id=randomBytes(32).toString('hex');
  await put('session',{id,uid:u.id,exp:Date.now()+6048e5});
  (await cookies()).set('sid',id,{httpOnly:true,sameSite:'lax',secure:process.env.NODE_ENV==='production',path:'/',maxAge:604800});
}
export async function signOut(){
  const c=await cookies();
  await del(c.get('sid')?.value??'-');
  c.delete('sid');
}
