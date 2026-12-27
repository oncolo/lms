'use client';
import {useEffect,useState} from 'react';
export default function Timer({end}){const[t,set]=useState(null);useEffect(()=>{const i=setInterval(()=>{const s=Math.max(0,Math.floor((end-Date.now())/1000));set(s);if(!s){clearInterval(i);const f=document.getElementById('exam');f.noValidate=true;f.requestSubmit()}},1000);return()=>clearInterval(i)},[end]);
return <div className="timer" role="timer">{t==null?'…':`${Math.floor(t/60)}:${String(t%60).padStart(2,'0')}`} remaining</div>}
