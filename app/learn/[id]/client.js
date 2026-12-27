'use client';
import {useRef,useTransition} from 'react';import {watched} from '../../actions';
export default function Video({src,id}){const max=useRef(0);const[,start]=useTransition();return <video src={src} controls controlsList="nodownload"
 onTimeUpdate={e=>{const v=e.target;if(!v.seeking&&v.currentTime-max.current<2)max.current=Math.max(max.current,v.currentTime)}}
 onSeeking={e=>{if(e.target.currentTime>max.current+1)e.target.currentTime=max.current}}
 onEnded={()=>start(()=>watched(id))}/>}
