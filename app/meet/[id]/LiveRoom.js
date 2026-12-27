'use client';
import { useState, useEffect, useRef, useCallback } from 'react';

const ICE_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

function VideoTile({ stream, name, role, isHost, mic, cam, screen, hand, muted = false, isLocal = false }) {
  const videoRef = useRef(null);
  const audioRef = useRef(null);

  useEffect(() => {
    if (videoRef.current && stream) {
      if (videoRef.current.srcObject !== stream) {
        videoRef.current.srcObject = stream;
      }
      videoRef.current.play?.().catch(() => {});
    }
    if (!muted && audioRef.current && stream) {
      if (audioRef.current.srcObject !== stream) {
        audioRef.current.srcObject = stream;
      }
      audioRef.current.volume = 1;
      audioRef.current.play?.().catch(() => {});
    }
  }, [stream, muted, cam, screen, mic]);

  const showVideo = Boolean(stream && (cam || screen) && stream.getVideoTracks().some((t) => t.readyState === 'live' && t.enabled));

  return (
    <div style={{
      position: 'relative',
      background: '#0f1d3e',
      borderRadius: 16,
      overflow: 'hidden',
      border: hand ? '2px solid #f59e0b' : isHost ? '2px solid #3b82f6' : '1px solid rgba(255,255,255,0.12)',
      minHeight: 220,
      height: '100%',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      boxShadow: '0 10px 30px rgba(0,0,0,0.35)',
    }}>
      {!muted && <audio ref={audioRef} autoPlay playsInline />}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        style={{
          width: showVideo ? '100%' : '1px',
          height: showVideo ? '100%' : '1px',
          position: showVideo ? 'static' : 'absolute',
          opacity: showVideo ? 1 : 0,
          objectFit: screen ? 'contain' : 'cover',
          transform: isLocal && !screen ? 'scaleX(-1)' : 'none',
          background: '#050b18',
          pointerEvents: 'none',
        }}
      />
      {!showVideo && (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 72, height: 72, borderRadius: '50%',
            background: isHost ? 'linear-gradient(135deg,#1546b8,#3b82f6)' : 'linear-gradient(135deg,#1e3a8a,#0ea5e9)',
            color: '#fff', display: 'grid', placeItems: 'center',
            fontSize: 28, fontWeight: 800,
            border: '2px solid rgba(255,255,255,0.2)',
          }}>
            {(name || 'U')[0].toUpperCase()}
          </div>
          <div style={{ fontSize: 13, color: '#94a3b8' }}>Camera off</div>
        </div>
      )}

      {/* Top badges */}
      <div style={{ position: 'absolute', top: 10, left: 10, right: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center', pointerEvents: 'none' }}>
        <div style={{ display: 'flex', gap: 6 }}>
          {isHost && (
            <span style={{ background: '#1546b8', color: '#fff', fontSize: 10.5, fontWeight: 800, padding: '3px 8px', borderRadius: 6 }}>
              HOST
            </span>
          )}
          {screen && (
            <span style={{ background: '#059669', color: '#fff', fontSize: 10.5, fontWeight: 800, padding: '3px 8px', borderRadius: 6 }}>
              SHARING SCREEN
            </span>
          )}
        </div>
        {hand && (
          <span style={{ background: '#f59e0b', color: '#0b1c47', fontSize: 11, fontWeight: 800, padding: '3px 9px', borderRadius: 99 }}>
            Hand Raised
          </span>
        )}
      </div>

      {/* Bottom nameplate */}
      <div style={{
        position: 'absolute', bottom: 10, left: 10,
        display: 'flex', alignItems: 'center', gap: 8,
        background: 'rgba(6,16,43,0.78)', backdropFilter: 'blur(6px)',
        padding: '5px 11px', borderRadius: 8, color: '#fff',
        fontSize: 12.5, fontWeight: 700,
      }}>
        <span style={{
          width: 8, height: 8, borderRadius: '50%',
          background: mic ? '#22c55e' : '#ef4444',
        }} />
        <span>{name}{isLocal ? ' (You)' : ''}</span>
        {role === 'instructor' && !isHost && (
          <span style={{ fontSize: 10, color: '#93c5fd' }}>Instructor</span>
        )}
      </div>
    </div>
  );
}

export default function LiveRoom({ session, courseTitle, user, isHost }) {
  const peerIdRef = useRef('');
  if (!peerIdRef.current) {
    peerIdRef.current = `${user.id}-${Math.random().toString(36).slice(2, 10)}`;
  }

  const localStreamRef = useRef(null);
  const screenStreamRef = useRef(null);
  const pcsRef = useRef(new Map());        // remotePeerId -> RTCPeerConnection
  const pendingIceRef = useRef(new Map()); // remotePeerId -> RTCIceCandidateInit[]
  const lastSeqRef = useRef(0);
  const lastChatTsRef = useRef(0);
  const lastForceMuteRef = useRef(0);

  const [joined, setJoined] = useState(false);
  const [insecureOrigin, setInsecureOrigin] = useState(false);
  const [status, setStatus] = useState(session.status || 'live');
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [screenOn, setScreenOn] = useState(false);
  const [handUp, setHandUp] = useState(false);
  const [mediaNotice, setMediaNotice] = useState('');
  const [localStream, setLocalStream] = useState(null);

  const [peers, setPeers] = useState([]);
  const [roster, setRoster] = useState([]); // enrolled students: { id, name, email, status: 'in_room'|'online'|'offline' }
  const [remoteStreams, setRemoteStreams] = useState({}); // remotePeerId -> MediaStream
  const [chat, setChat] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [sideTab, setSideTab] = useState('chat'); // 'chat' | 'people' | null
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (typeof window !== 'undefined' && !window.isSecureContext) {
      setInsecureOrigin(true);
    }
  }, []);

  const signalUrl = `/api/live/${encodeURIComponent(session.id)}/signal`;

  const postSignal = useCallback(async (payload) => {
    try {
      const res = await fetch(signalUrl, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ peerId: peerIdRef.current, ...payload }),
      });
      return await res.json().catch(() => ({}));
    } catch {
      return {};
    }
  }, [signalUrl]);

  const closePeer = useCallback((remoteId) => {
    const pc = pcsRef.current.get(remoteId);
    if (pc) {
      try { pc.close(); } catch {}
      pcsRef.current.delete(remoteId);
    }
    pendingIceRef.current.delete(remoteId);
    setRemoteStreams((prev) => {
      if (!prev[remoteId]) return prev;
      const next = { ...prev };
      delete next[remoteId];
      return next;
    });
  }, []);

  const createPeerConnection = useCallback((remoteId, initiator) => {
    const existing = pcsRef.current.get(remoteId);
    if (existing) return existing;

    const pc = new RTCPeerConnection(ICE_CONFIG);
    pcsRef.current.set(remoteId, pc);

    // Attach current local tracks (screen video overrides camera video when sharing)
    const camStream = localStreamRef.current;
    const scrStream = screenStreamRef.current;
    const audioTracks = camStream ? camStream.getAudioTracks() : [];
    const videoTracks = scrStream
      ? scrStream.getVideoTracks()
      : camStream
        ? camStream.getVideoTracks()
        : [];

    if (audioTracks.length) {
      for (const track of audioTracks) pc.addTrack(track, camStream);
    } else {
      try { pc.addTransceiver('audio', { direction: 'recvonly' }); } catch {}
    }
    if (videoTracks.length) {
      const vs = scrStream || camStream;
      for (const track of videoTracks) pc.addTrack(track, vs);
    } else {
      try { pc.addTransceiver('video', { direction: 'recvonly' }); } catch {}
    }

    pc.ontrack = (event) => {
      const track = event.track;
      setRemoteStreams((prev) => {
        const existing = prev[remoteId];
        if (existing) {
          if (!existing.getTracks().some((t) => t.id === track.id)) {
            existing.addTrack(track);
          }
          // Return a new MediaStream reference so React re-renders & plays audio/video
          return { ...prev, [remoteId]: new MediaStream(existing.getTracks()) };
        }
        const ms = event.streams?.[0] ? new MediaStream(event.streams[0].getTracks()) : new MediaStream([track]);
        return { ...prev, [remoteId]: ms };
      });
    };

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        postSignal({
          action: 'signal',
          to: remoteId,
          type: 'candidate',
          payload: event.candidate.toJSON ? event.candidate.toJSON() : event.candidate,
        });
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        closePeer(remoteId);
      }
    };

    if (initiator) {
      (async () => {
        try {
          const offer = await pc.createOffer({
            offerToReceiveAudio: true,
            offerToReceiveVideo: true,
          });
          await pc.setLocalDescription(offer);
          await postSignal({
            action: 'signal',
            to: remoteId,
            type: 'offer',
            payload: offer,
          });
        } catch (err) {
          console.error('Offer error:', err);
        }
      })();
    }

    return pc;
  }, [postSignal, closePeer]);

  // Acquire local media and join room
  const handleJoin = async () => {
    setMediaNotice('');
    if (typeof window !== 'undefined' && !window.isSecureContext) {
      setMediaNotice(`Microphone & camera require HTTPS or http://localhost:3000 (you are on ${window.location.origin}).`);
    }
    let stream = null;
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('mediaDevices unavailable');
      }
      stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      setCamOn(true);
      setMicOn(true);
    } catch {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error('mediaDevices unavailable');
        }
        stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
          video: false,
        });
        setCamOn(false);
        setMicOn(true);
        setMediaNotice('Joined with microphone only (camera unavailable or blocked).');
      } catch {
        setCamOn(false);
        setMicOn(false);
        if (typeof window !== 'undefined' && window.isSecureContext) {
          setMediaNotice('Joined in listen & chat mode (camera/mic permission blocked or not found).');
        }
      }
    }

    localStreamRef.current = stream;
    setLocalStream(stream);

    const res = await postSignal({
      action: 'join',
      mic: Boolean(stream?.getAudioTracks().length),
      cam: Boolean(stream?.getVideoTracks().length),
      screen: false,
    });
    if (res.status) setStatus(res.status);
    if (res.lastSeq) lastSeqRef.current = res.lastSeq;
    if (Array.isArray(res.chat)) {
      setChat(res.chat);
      const latest = res.chat[res.chat.length - 1];
      if (latest) lastChatTsRef.current = latest.ts;
    }
    if (Array.isArray(res.peers)) {
      setPeers(res.peers);
    }
    setJoined(true);
  };

  // Cleanup on unmount
  useEffect(() => {
    const pid = peerIdRef.current;
    return () => {
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (screenStreamRef.current) {
        screenStreamRef.current.getTracks().forEach((t) => t.stop());
      }
      for (const pc of pcsRef.current.values()) {
        try { pc.close(); } catch {}
      }
      pcsRef.current.clear();
      try {
        navigator.sendBeacon?.(
          signalUrl,
          new Blob([JSON.stringify({ action: 'leave', peerId: pid })], { type: 'application/json' })
        );
      } catch {}
    };
  }, [signalUrl]);

  // Elapsed timer
  useEffect(() => {
    if (!joined || status !== 'live') return;
    const t = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(t);
  }, [joined, status]);

  // Polling loop for peers, WebRTC signals, and live chat
  useEffect(() => {
    if (!joined) return;
    let active = true;

    const tick = async () => {
      try {
        const qs = new URLSearchParams({
          peerId: peerIdRef.current,
          since: String(lastSeqRef.current),
          chatSince: String(lastChatTsRef.current),
        });
        const res = await fetch(`${signalUrl}?${qs.toString()}`, { cache: 'no-store' });
        if (!res.ok || !active) return;
        const data = await res.json();

        if (data.status) setStatus(data.status);
        if (Array.isArray(data.roster)) setRoster(data.roster);

        // Handle host "mute all"
        if (!isHost && data.forceMutedAt && data.forceMutedAt > lastForceMuteRef.current) {
          lastForceMuteRef.current = data.forceMutedAt;
          if (localStreamRef.current) {
            localStreamRef.current.getAudioTracks().forEach((t) => { t.enabled = false; });
          }
          setMicOn(false);
          postSignal({ action: 'state', mic: false });
        }

        // Sync peers & initiate connections deterministically
        if (Array.isArray(data.peers)) {
          setPeers(data.peers);
          const present = new Set(data.peers.map((p) => p.peerId));
          for (const pid of pcsRef.current.keys()) {
            if (!present.has(pid)) closePeer(pid);
          }
          for (const p of data.peers) {
            if (p.peerId === peerIdRef.current) continue;
            if (!pcsRef.current.has(p.peerId) && peerIdRef.current < p.peerId) {
              createPeerConnection(p.peerId, true);
            }
          }
        }

        // Process incoming WebRTC signals (with ICE candidate queuing)
        if (Array.isArray(data.signals) && data.signals.length > 0) {
          for (const sig of data.signals) {
            if (sig.seq > lastSeqRef.current) lastSeqRef.current = sig.seq;
            const pc = createPeerConnection(sig.from, false);
            try {
              if (sig.type === 'offer') {
                await pc.setRemoteDescription(new RTCSessionDescription(sig.payload));
                const queued = pendingIceRef.current.get(sig.from) || [];
                pendingIceRef.current.delete(sig.from);
                for (const c of queued) {
                  try { await pc.addIceCandidate(new RTCIceCandidate(c)); } catch {}
                }
                const answer = await pc.createAnswer();
                await pc.setLocalDescription(answer);
                await postSignal({
                  action: 'signal',
                  to: sig.from,
                  type: 'answer',
                  payload: answer,
                });
              } else if (sig.type === 'answer') {
                if (pc.signalingState === 'have-local-offer') {
                  await pc.setRemoteDescription(new RTCSessionDescription(sig.payload));
                  const queued = pendingIceRef.current.get(sig.from) || [];
                  pendingIceRef.current.delete(sig.from);
                  for (const c of queued) {
                    try { await pc.addIceCandidate(new RTCIceCandidate(c)); } catch {}
                  }
                }
              } else if (sig.type === 'candidate' && sig.payload) {
                if (pc.remoteDescription && pc.remoteDescription.type) {
                  await pc.addIceCandidate(new RTCIceCandidate(sig.payload));
                } else {
                  const arr = pendingIceRef.current.get(sig.from) || [];
                  arr.push(sig.payload);
                  pendingIceRef.current.set(sig.from, arr);
                }
              }
            } catch (err) {
              console.warn('WebRTC signal error:', err?.message);
            }
          }
        }
        if (typeof data.lastSeq === 'number' && data.lastSeq > lastSeqRef.current) {
          lastSeqRef.current = data.lastSeq;
        }

        // Append new chat messages
        if (Array.isArray(data.chat) && data.chat.length > 0) {
          setChat((prev) => {
            const seen = new Set(prev.map((m) => m.id));
            const merged = [...prev];
            for (const m of data.chat) {
              if (!seen.has(m.id)) merged.push(m);
              if (m.ts > lastChatTsRef.current) lastChatTsRef.current = m.ts;
            }
            return merged;
          });
        }
      } catch {}
    };

    tick();
    const interval = setInterval(tick, 1200);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [joined, signalUrl, isHost, postSignal, createPeerConnection, closePeer]);

  const toggleMic = async () => {
    const stream = localStreamRef.current;
    const next = !micOn;
    if (stream && stream.getAudioTracks().length) {
      stream.getAudioTracks().forEach((t) => { t.enabled = next; });
      setMicOn(next);
      postSignal({ action: 'state', mic: next });
      return;
    }
    if (next && navigator.mediaDevices?.getUserMedia) {
      try {
        const audioStream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        });
        const newTrack = audioStream.getAudioTracks()[0];
        const base = localStreamRef.current || new MediaStream();
        base.addTrack(newTrack);
        localStreamRef.current = base;
        setLocalStream(new MediaStream(base.getTracks()));
        for (const pc of pcsRef.current.values()) {
          const sender = pc.getSenders().find((s) => s.track?.kind === 'audio' || s.track === null);
          if (sender) {
            try { await sender.replaceTrack(newTrack); } catch { pc.addTrack(newTrack, base); }
          } else {
            pc.addTrack(newTrack, base);
          }
        }
        setMicOn(true);
        setMediaNotice('');
        postSignal({ action: 'state', mic: true });
      } catch {
        setMediaNotice('Microphone permission blocked. Open http://localhost:3000 and click Allow.');
      }
    } else if (next) {
      setMediaNotice('Microphone requires HTTPS or http://localhost:3000.');
    }
  };

  const toggleCam = async () => {
    const stream = localStreamRef.current;
    const next = !camOn;
    if (stream && stream.getVideoTracks().length) {
      stream.getVideoTracks().forEach((t) => { t.enabled = next; });
      setCamOn(next);
      postSignal({ action: 'state', cam: next });
      return;
    }
    if (next && navigator.mediaDevices?.getUserMedia) {
      try {
        const vidStream = await navigator.mediaDevices.getUserMedia({ video: true });
        const newTrack = vidStream.getVideoTracks()[0];
        const base = localStreamRef.current || new MediaStream();
        base.addTrack(newTrack);
        localStreamRef.current = base;
        setLocalStream(new MediaStream(base.getTracks()));
        for (const pc of pcsRef.current.values()) {
          const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
          if (sender) {
            try { await sender.replaceTrack(newTrack); } catch { pc.addTrack(newTrack, base); }
          } else {
            pc.addTrack(newTrack, base);
          }
        }
        setCamOn(true);
        setMediaNotice('');
        postSignal({ action: 'state', cam: true });
      } catch {
        setMediaNotice('Camera permission blocked. Open http://localhost:3000 and click Allow.');
      }
    } else if (next) {
      setMediaNotice('Camera requires HTTPS or http://localhost:3000.');
    }
  };

  const stopScreenShare = useCallback(async () => {
    const scr = screenStreamRef.current;
    if (scr) {
      scr.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    }
    const camTrack = localStreamRef.current?.getVideoTracks()?.[0] || null;
    for (const pc of pcsRef.current.values()) {
      const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
      if (sender && camTrack) {
        try { await sender.replaceTrack(camTrack); } catch {}
      }
    }
    setLocalStream(localStreamRef.current);
    setScreenOn(false);
    postSignal({ action: 'state', screen: false, cam: camOn });
  }, [camOn, postSignal]);

  const toggleScreenShare = async () => {
    if (screenOn) {
      await stopScreenShare();
      return;
    }
    try {
      const scr = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      const scrTrack = scr.getVideoTracks()[0];
      scrTrack.onended = () => { stopScreenShare(); };
      screenStreamRef.current = scr;

      for (const pc of pcsRef.current.values()) {
        const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
        if (sender) {
          await sender.replaceTrack(scrTrack);
        } else {
          pc.addTrack(scrTrack, scr);
        }
      }
      setLocalStream(scr);
      setScreenOn(true);
      postSignal({ action: 'state', screen: true });
    } catch {
      // User cancelled screen share dialog
    }
  };

  const toggleHand = () => {
    const next = !handUp;
    setHandUp(next);
    postSignal({ action: 'state', hand: next });
  };

  const sendChat = async (e) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text) return;
    setChatInput('');
    const res = await postSignal({ action: 'chat', text });
    if (res.message) {
      setChat((prev) => (prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]));
      if (res.message.ts > lastChatTsRef.current) lastChatTsRef.current = res.message.ts;
    }
  };

  const handleEndClass = async () => {
    if (!confirm('End this live class for all students?')) return;
    await postSignal({ action: 'end' });
    setStatus('ended');
  };

  const handleStartClass = async () => {
    await postSignal({ action: 'start' });
    setStatus('live');
  };

  const handleLeave = async () => {
    await postSignal({ action: 'leave' });
    window.location.href = isHost ? '/live' : `/learn/${session.course}`;
  };

  const fmtTime = (sec) => {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    const p = (n) => String(n).padStart(2, '0');
    return h > 0 ? `${p(h)}:${p(m)}:${p(s)}` : `${p(m)}:${p(s)}`;
  };

  // Pre-join lobby
  if (!joined) {
    return (
      <div style={{ minHeight: '100vh', background: 'linear-gradient(145deg,#050e24 0%,#0b1c47 55%,#1546b8 100%)', color: '#fff', display: 'grid', placeItems: 'center', padding: 24 }}>
        <div style={{ width: '100%', maxWidth: 540, background: 'rgba(15,29,62,0.92)', border: '1px solid rgba(255,255,255,0.14)', borderRadius: 22, padding: '36px 32px', textAlign: 'center', boxShadow: '0 24px 64px rgba(0,0,0,0.45)' }}>
          <div style={{ display: 'inline-flex', background: '#fff', borderRadius: 14, padding: '10px 18px', marginBottom: 18 }}>
            <img src="/images/universal-lms-logo.png" alt="Universal" style={{ height: 42, width: 'auto', display: 'block' }} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginBottom: 12 }}>
            <span style={{ background: status === 'live' ? 'rgba(239,68,68,0.2)' : 'rgba(59,130,246,0.2)', color: status === 'live' ? '#fca5a5' : '#93c5fd', border: `1px solid ${status === 'live' ? 'rgba(239,68,68,0.45)' : 'rgba(59,130,246,0.45)'}`, padding: '4px 12px', borderRadius: 99, fontSize: 11.5, fontWeight: 800 }}>
              {status === 'live' ? '\u25CF LIVE CLASS' : status.toUpperCase()}
            </span>
            <span style={{ background: 'rgba(255,255,255,0.1)', color: '#e2e8f0', padding: '4px 12px', borderRadius: 99, fontSize: 11.5, fontWeight: 700 }}>
              Universal Native Classroom
            </span>
          </div>
          <h1 style={{ margin: '0 0 8px', fontSize: 24, fontWeight: 800 }}>{session.title}</h1>
          <p style={{ margin: '0 0 6px', color: '#94a3b8', fontSize: 14 }}>{courseTitle}</p>
          <p style={{ margin: '0 0 24px', color: '#64748b', fontSize: 13 }}>
            Host: <strong style={{ color: '#cbd5e1' }}>{session.hostName}</strong> {'\u00B7'} Joining as <strong style={{ color: '#cbd5e1' }}>{user.name}</strong>
          </p>

          {insecureOrigin && (
            <div style={{ background: 'rgba(245,158,11,0.16)', border: '1px solid rgba(245,158,11,0.45)', borderRadius: 12, padding: '12px 16px', marginBottom: 16, fontSize: 13, color: '#fde68a', textAlign: 'left' }}>
              <strong>Camera &amp; Microphone blocked on this address.</strong>
              <div style={{ marginTop: 4 }}>
                Browsers only allow camera &amp; mic on <code>localhost</code> or <code>HTTPS</code>.
              </div>
              <button
                type="button"
                onClick={() => {
                  const port = window.location.port ? `:${window.location.port}` : '';
                  window.location.href = `http://localhost${port}${window.location.pathname}${window.location.search}`;
                }}
                style={{ marginTop: 10, border: 0, borderRadius: 8, padding: '8px 14px', fontSize: 12.5, fontWeight: 800, background: '#f59e0b', color: '#0b1c47', cursor: 'pointer' }}
              >
                Open on http://localhost:{typeof window !== 'undefined' ? (window.location.port || '3000') : '3000'} (Enable Mic &amp; Cam) {'\u2192'}
              </button>
            </div>
          )}

          {status === 'ended' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.35)', borderRadius: 12, padding: '14px 18px', fontSize: 13.5, color: '#fecaca' }}>
                This live class has ended.
              </div>
              {isHost && (
                <button type="button" onClick={handleStartClass} style={{ border: 0, borderRadius: 12, padding: '13px 22px', fontSize: 14, fontWeight: 800, color: '#fff', background: '#16a34a', cursor: 'pointer' }}>
                  Restart Live Class
                </button>
              )}
              <a href={isHost ? '/live' : `/learn/${session.course}`} style={{ color: '#93c5fd', fontSize: 13.5, fontWeight: 700, textDecoration: 'none' }}>
                {'\u2190'} Go Back
              </a>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <button type="button" onClick={handleJoin} style={{ border: 0, borderRadius: 12, padding: '14px 28px', fontSize: 15, fontWeight: 800, color: '#fff', background: 'linear-gradient(135deg,#1546b8,#2563eb)', boxShadow: '0 10px 26px rgba(37,99,235,0.4)', cursor: 'pointer' }}>
                {isHost ? 'Start & Enter Live Room \u2192' : 'Join Live Classroom \u2192'}
              </button>
              <a href={isHost ? '/live' : `/learn/${session.course}`} style={{ color: '#94a3b8', fontSize: 13, textDecoration: 'none' }}>
                {'\u2190'} Cancel &amp; Return
              </a>
            </div>
          )}
        </div>
      </div>
    );
  }

  const remotePeers = peers.filter((p) => p.peerId !== peerIdRef.current);
  const totalTiles = 1 + remotePeers.length;
  const cols = totalTiles === 1 ? 1 : totalTiles <= 4 ? 2 : 3;

  return (
    <div style={{ height: '100vh', background: '#060d20', color: '#fff', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      {/* Top Bar */}
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 20px', background: '#0b1530', borderBottom: '1px solid rgba(255,255,255,0.09)', gap: 12, flexWrap: 'wrap', flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <img src="/images/universal-lms-logo.png" alt="Universal" style={{ height: 30, background: '#fff', borderRadius: 8, padding: '3px 7px' }} />
          <div>
            <div style={{ fontWeight: 800, fontSize: 14.5 }}>{session.title}</div>
            <div style={{ fontSize: 11.5, color: '#94a3b8' }}>{courseTitle} {'\u00B7'} Host: {session.hostName}</div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ background: status === 'live' ? 'rgba(239,68,68,0.2)' : 'rgba(148,163,184,0.2)', color: status === 'live' ? '#f87171' : '#cbd5e1', border: `1px solid ${status === 'live' ? 'rgba(239,68,68,0.45)' : 'rgba(148,163,184,0.35)'}`, padding: '4px 11px', borderRadius: 99, fontSize: 11.5, fontWeight: 800 }}>
            {status === 'live' ? `\u25CF LIVE  ${fmtTime(elapsed)}` : status.toUpperCase()}
          </span>
          <span style={{ background: 'rgba(255,255,255,0.08)', padding: '4px 11px', borderRadius: 99, fontSize: 12, fontWeight: 700 }}>
            {peers.length || 1} in room
          </span>
        </div>
      </header>

      {mediaNotice && (
        <div style={{ background: 'rgba(245,158,11,0.14)', borderBottom: '1px solid rgba(245,158,11,0.3)', color: '#fde68a', fontSize: 12.5, padding: '7px 20px', textAlign: 'center' }}>
          {mediaNotice}
        </div>
      )}

      {/* Main Content Area */}
      <div style={{ flex: 1, display: 'flex', minHeight: 0, overflow: 'hidden' }}>
        {/* Video Grid */}
        <main style={{ flex: 1, padding: 16, overflowY: 'auto', display: 'grid', gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap: 14, alignContent: totalTiles === 1 ? 'stretch' : 'start' }}>
          <VideoTile
            stream={localStream}
            name={user.name}
            role={user.role}
            isHost={isHost}
            mic={micOn}
            cam={camOn}
            screen={screenOn}
            hand={handUp}
            muted
            isLocal
          />
          {remotePeers.map((p) => (
            <VideoTile
              key={p.peerId}
              stream={remoteStreams[p.peerId] || null}
              name={p.name}
              role={p.role}
              isHost={p.isHost}
              mic={p.mic}
              cam={p.cam}
              screen={p.screen}
              hand={p.hand}
            />
          ))}
        </main>

        {/* Right Sidebar: Chat / Participants */}
        {sideTab && (
          <aside style={{ width: 320, background: '#0b1530', borderLeft: '1px solid rgba(255,255,255,0.09)', display: 'flex', flexDirection: 'column', flexShrink: 0 }}>
            <div style={{ display: 'flex', borderBottom: '1px solid rgba(255,255,255,0.09)' }}>
              <button type="button" onClick={() => setSideTab('chat')} style={{ flex: 1, padding: '12px 10px', border: 0, background: sideTab === 'chat' ? '#1546b8' : 'transparent', color: '#fff', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}>
                Chat ({chat.length})
              </button>
              <button type="button" onClick={() => setSideTab('people')} style={{ flex: 1, padding: '12px 10px', border: 0, background: sideTab === 'people' ? '#1546b8' : 'transparent', color: '#fff', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}>
                People ({peers.length || 1})
              </button>
            </div>

            {sideTab === 'chat' ? (
              <>
                <div style={{ flex: 1, overflowY: 'auto', padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {chat.length === 0 && (
                    <p style={{ color: '#64748b', fontSize: 12.5, textAlign: 'center', margin: '24px 0' }}>No messages yet. Say hello!</p>
                  )}
                  {chat.map((m) => (
                    <div key={m.id} style={{ background: m.uid === user.id ? 'rgba(21,70,184,0.35)' : 'rgba(255,255,255,0.06)', borderRadius: 10, padding: '8px 11px' }}>
                      <div style={{ fontSize: 11, fontWeight: 800, color: m.isHost ? '#93c5fd' : '#cbd5e1', marginBottom: 3 }}>
                        {m.name}{m.isHost ? ' (Host)' : ''}
                      </div>
                      <div style={{ fontSize: 13, lineHeight: 1.45, color: '#f8fafc', wordBreak: 'break-word' }}>{m.text}</div>
                    </div>
                  ))}
                </div>
                <form onSubmit={sendChat} style={{ padding: 12, borderTop: '1px solid rgba(255,255,255,0.09)', display: 'flex', gap: 8 }}>
                  <input
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Type a message..."
                    style={{ flex: 1, background: '#060d20', border: '1px solid rgba(255,255,255,0.16)', borderRadius: 8, padding: '8px 10px', color: '#fff', fontSize: 13 }}
                  />
                  <button type="submit" style={{ border: 0, background: '#1546b8', color: '#fff', borderRadius: 8, padding: '8px 14px', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}>
                    Send
                  </button>
                </form>
              </>
            ) : (
              <div style={{ flex: 1, overflowY: 'auto', padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
                {isHost && (
                  <button type="button" onClick={() => postSignal({ action: 'mute_all' })} style={{ marginBottom: 8, border: '1px solid rgba(255,255,255,0.2)', background: 'rgba(239,68,68,0.18)', color: '#fca5a5', borderRadius: 8, padding: '8px 12px', fontWeight: 700, fontSize: 12.5, cursor: 'pointer' }}>
                    Mute All Students
                  </button>
                )}
                {peers.map((p) => (
                  <div key={p.peerId} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '9px 11px', borderRadius: 10, background: 'rgba(255,255,255,0.05)', gap: 8 }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {p.name}{p.peerId === peerIdRef.current ? ' (You)' : ''}
                      </div>
                      <div style={{ fontSize: 11, color: p.isHost ? '#93c5fd' : '#94a3b8' }}>
                        {p.isHost ? 'Host' : 'In Room'}{p.hand ? ' \u00B7 Hand Raised' : ''}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                      <span style={{ fontSize: 10.5, fontWeight: 700, color: p.mic ? '#4ade80' : '#f87171' }}>
                        {p.mic ? 'MIC' : 'MUTE'}
                      </span>
                      {isHost && p.peerId !== peerIdRef.current && (
                        <button type="button" onClick={() => postSignal({ action: 'kick', targetPeerId: p.peerId })} style={{ border: 0, background: 'rgba(239,68,68,0.2)', color: '#fca5a5', borderRadius: 6, padding: '3px 7px', fontSize: 11, cursor: 'pointer' }}>
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                ))}

                {isHost && roster.length > 0 && (() => {
                  const waitingOnline = roster.filter((s) => s.status === 'online');
                  const offline = roster.filter((s) => s.status === 'offline');
                  return (
                    <>
                      <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid rgba(255,255,255,0.09)', fontSize: 11, fontWeight: 800, color: '#4ade80', letterSpacing: '0.04em', textTransform: 'uppercase' }}>
                        {'\u25CF'} Online — Not Joined ({waitingOnline.length})
                      </div>
                      {waitingOnline.length === 0 ? (
                        <div style={{ fontSize: 11.5, color: '#64748b' }}>None waiting</div>
                      ) : waitingOnline.map((s) => (
                        <div key={s.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '7px 10px', borderRadius: 8, background: 'rgba(34,197,94,0.1)', border: '1px solid rgba(34,197,94,0.22)', gap: 8 }}>
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: 12.5, fontWeight: 700, color: '#dcfce7', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.name}</div>
                            <div style={{ fontSize: 10.5, color: '#86efac', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.email}</div>
                          </div>
                          <span style={{ fontSize: 10, fontWeight: 800, color: '#4ade80', flexShrink: 0 }}>ONLINE</span>
                        </div>
                      ))}

                      <div style={{ marginTop: 10, fontSize: 11, fontWeight: 800, color: '#94a3b8', letterSpacing: '0.04em', textTransform: 'uppercase' }}>
                        Offline / Not Online ({offline.length})
                      </div>
                      {offline.length === 0 ? (
                        <div style={{ fontSize: 11.5, color: '#64748b' }}>All students online</div>
                      ) : offline.map((s) => (
                        <div key={s.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '7px 10px', borderRadius: 8, background: 'rgba(255,255,255,0.03)', gap: 8 }}>
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: 12.5, fontWeight: 600, color: '#cbd5e1', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.name}</div>
                            <div style={{ fontSize: 10.5, color: '#64748b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.email}</div>
                          </div>
                          <span style={{ fontSize: 10, fontWeight: 700, color: '#64748b', flexShrink: 0 }}>OFFLINE</span>
                        </div>
                      ))}
                    </>
                  );
                })()}
              </div>
            )}
          </aside>
        )}
      </div>

      {/* Bottom Controls Dock */}
      <footer style={{ background: '#0b1530', borderTop: '1px solid rgba(255,255,255,0.09)', padding: '12px 20px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, flexWrap: 'wrap', flexShrink: 0 }}>
        <button type="button" onClick={toggleMic} style={{ border: 0, borderRadius: 10, padding: '10px 16px', fontWeight: 700, fontSize: 13, cursor: 'pointer', background: micOn ? 'rgba(255,255,255,0.12)' : '#dc2626', color: '#fff' }}>
          {micOn ? 'Mute Mic' : 'Unmute Mic'}
        </button>
        <button type="button" onClick={toggleCam} style={{ border: 0, borderRadius: 10, padding: '10px 16px', fontWeight: 700, fontSize: 13, cursor: 'pointer', background: camOn ? 'rgba(255,255,255,0.12)' : '#dc2626', color: '#fff' }}>
          {camOn ? 'Stop Video' : 'Start Video'}
        </button>
        <button type="button" onClick={toggleScreenShare} style={{ border: 0, borderRadius: 10, padding: '10px 16px', fontWeight: 700, fontSize: 13, cursor: 'pointer', background: screenOn ? '#059669' : 'rgba(255,255,255,0.12)', color: '#fff' }}>
          {screenOn ? 'Stop Sharing' : 'Share Screen'}
        </button>
        {!isHost && (
          <button type="button" onClick={toggleHand} style={{ border: 0, borderRadius: 10, padding: '10px 16px', fontWeight: 700, fontSize: 13, cursor: 'pointer', background: handUp ? '#f59e0b' : 'rgba(255,255,255,0.12)', color: handUp ? '#0b1c47' : '#fff' }}>
            {handUp ? 'Lower Hand' : 'Raise Hand'}
          </button>
        )}
        <button type="button" onClick={() => setSideTab(sideTab === 'chat' ? null : 'chat')} style={{ border: 0, borderRadius: 10, padding: '10px 16px', fontWeight: 700, fontSize: 13, cursor: 'pointer', background: sideTab === 'chat' ? '#1546b8' : 'rgba(255,255,255,0.12)', color: '#fff' }}>
          Chat
        </button>
        <button type="button" onClick={() => setSideTab(sideTab === 'people' ? null : 'people')} style={{ border: 0, borderRadius: 10, padding: '10px 16px', fontWeight: 700, fontSize: 13, cursor: 'pointer', background: sideTab === 'people' ? '#1546b8' : 'rgba(255,255,255,0.12)', color: '#fff' }}>
          People
        </button>
        {isHost && status === 'live' && (
          <button type="button" onClick={handleEndClass} style={{ border: 0, borderRadius: 10, padding: '10px 18px', fontWeight: 800, fontSize: 13, cursor: 'pointer', background: '#b91c1c', color: '#fff' }}>
            End Class
          </button>
        )}
        <button type="button" onClick={handleLeave} style={{ border: '1px solid rgba(255,255,255,0.2)', borderRadius: 10, padding: '10px 18px', fontWeight: 700, fontSize: 13, cursor: 'pointer', background: 'rgba(255,255,255,0.08)', color: '#fff' }}>
          Leave Room
        </button>
      </footer>
    </div>
  );
}
