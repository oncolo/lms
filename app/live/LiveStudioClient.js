'use client';
import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';

export default function LiveStudioClient({ user }) {
  const [courses, setCourses] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [students, setStudents] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState(null);

  const [title, setTitle] = useState('');
  const [type, setType] = useState('builtin');
  const [link, setLink] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const loadData = useCallback(async (cid = '', silent = false) => {
    if (!silent) setLoading(true);
    try {
      const qs = cid ? `?course=${encodeURIComponent(cid)}` : '';
      const res = await fetch(`/api/live${qs}`, { cache: 'no-store' });
      const d = await res.json();
      if (!res.ok) {
        setMsg({ ok: false, text: d.error || 'Failed to load live studio.' });
        return;
      }
      setCourses(d.courses || []);
      if (cid) {
        setStudents(d.students || []);
        setSessions(d.sessions || []);
      }
    } catch {
      setMsg({ ok: false, text: 'Network error.' });
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData('');
  }, [loadData]);

  useEffect(() => {
    if (!selectedId) return;
    const t = setInterval(() => {
      loadData(selectedId, true);
    }, 5000);
    return () => clearInterval(t);
  }, [selectedId, loadData]);

  const selectCourse = (cid) => {
    setSelectedId(cid);
    setMsg(null);
    const c = courses.find((x) => x.id === cid);
    setTitle(c ? `${c.title} — Live Session` : '');
    loadData(cid);
  };

  const handleGoLive = async (e) => {
    e.preventDefault();
    if (!selectedId) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch('/api/live', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ course: selectedId, title, type, link, note }),
      });
      const d = await res.json();
      if (!res.ok) {
        setMsg({ ok: false, text: d.error || 'Could not start live session.' });
      } else {
        setMsg({ ok: true, text: 'Live session started! Click "Enter Live Room" below.' });
        setNote('');
        await loadData(selectedId);
      }
    } catch {
      setMsg({ ok: false, text: 'Network error.' });
    } finally {
      setBusy(false);
    }
  };

  const setStatus = async (id, status) => {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch('/api/live', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ id, status }),
      });
      const d = await res.json();
      if (!res.ok) setMsg({ ok: false, text: d.error || 'Update failed.' });
      else {
        setMsg({ ok: true, text: status === 'ended' ? 'Session ended.' : 'Session is now LIVE.' });
        await loadData(selectedId);
      }
    } catch {
      setMsg({ ok: false, text: 'Network error.' });
    } finally {
      setBusy(false);
    }
  };

  const selectedCourse = courses.find((c) => c.id === selectedId);
  const onlineStudents = students.filter((s) => s.online);
  const offlineStudents = students.filter((s) => !s.online);
  const activeSession = sessions.find((s) => s.status === 'live');
  const canHost = ['super', 'instructor'].includes(user.role);

  return (
    <div style={{ minHeight: '100vh', background: '#f4f7fc', color: '#0f172a' }}>
      {/* Top Studio Header */}
      <header style={{ background: 'linear-gradient(135deg,#0b1c47 0%,#1546b8 100%)', color: '#fff', padding: '16px 28px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <img src="/images/universal-lms-logo.png" alt="Logo" style={{ height: 38, background: '#fff', borderRadius: 10, padding: '4px 8px' }} />
          <div>
            <div style={{ fontWeight: 800, fontSize: 18 }}>Teacher Live Studio</div>
            <div style={{ fontSize: 12, color: 'rgba(226,232,240,.85)' }}>
              1. Select Class {'\u2192'} 2. View Online Students {'\u2192'} 3. Go Live
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <button type="button" onClick={() => loadData(selectedId)} style={{ background: 'rgba(255,255,255,.14)', color: '#fff', border: '1px solid rgba(255,255,255,.25)', padding: '8px 14px', borderRadius: 8, fontWeight: 700, cursor: 'pointer' }}>
            Refresh Online Status
          </button>
          <Link href="/admin" style={{ background: '#fff', color: '#0b1c47', padding: '8px 14px', borderRadius: 8, fontWeight: 700, textDecoration: 'none', fontSize: 13 }}>
            {'\u2190'} Back to Admin
          </Link>
        </div>
      </header>

      <main style={{ maxWidth: 1180, margin: '0 auto', padding: '26px 20px' }}>
        {msg && (
          <div style={{ marginBottom: 16, padding: '12px 16px', borderRadius: 10, fontWeight: 600, fontSize: 13.5, background: msg.ok ? '#ecfdf5' : '#fef2f2', color: msg.ok ? '#047857' : '#b91c1c', border: `1px solid ${msg.ok ? '#a7f3d0' : '#fecaca'}` }}>
            {msg.text}
          </div>
        )}

        {/* Step 1: Select a Class */}
        {!selectedId ? (
          <section>
            <h1 style={{ margin: '0 0 6px', fontSize: 22, color: '#0b1c47' }}>Step 1: Select a Class</h1>
            <p style={{ margin: '0 0 18px', color: '#64748b', fontSize: 14 }}>Choose a course to view enrolled students currently online and start a live session.</p>
            {loading ? (
              <p style={{ color: '#64748b' }}>Loading classes{'\u2026'}</p>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(270px,1fr))', gap: 16 }}>
                {courses.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => selectCourse(c.id)}
                    style={{ textAlign: 'left', background: '#fff', border: c.activeLive ? '2px solid #dc2626' : '1px solid #dbe4f2', borderRadius: 14, padding: 18, cursor: 'pointer', boxShadow: '0 4px 14px rgba(15,23,42,.05)', display: 'flex', flexDirection: 'column', gap: 10 }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                      <span style={{ fontSize: 11, fontWeight: 700, padding: '3px 9px', borderRadius: 99, background: c.activeLive ? '#fee2e2' : '#eff6ff', color: c.activeLive ? '#b91c1c' : '#1546b8' }}>
                        {c.activeLive ? '\u25CF LIVE NOW' : c.kind}
                      </span>
                      <span style={{ fontSize: 12, fontWeight: 700, color: c.onlineCount > 0 ? '#059669' : '#64748b' }}>
                        {c.inRoomCount > 0
                          ? `\u25CF ${c.inRoomCount} in room \u00B7 ${c.onlineCount} online`
                          : c.onlineCount > 0
                            ? `\u25CF ${c.onlineCount} online`
                            : '0 online'}
                      </span>
                    </div>
                    <div style={{ fontSize: 16, fontWeight: 800, color: '#0b1c47' }}>{c.title}</div>
                    <div style={{ fontSize: 12.5, color: '#64748b' }}>{c.enrolledCount} enrolled student(s)</div>
                    <div style={{ fontSize: 12.5, fontWeight: 700, color: '#1546b8', marginTop: 4 }}>Open Class &amp; View Students {'\u2192'}</div>
                  </button>
                ))}
              </div>
            )}
          </section>
        ) : (
          /* Step 2 & 3: Online Students + Go Live */
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
              <div>
                <button type="button" onClick={() => setSelectedId('')} style={{ background: 'none', border: 0, color: '#1546b8', fontWeight: 700, cursor: 'pointer', padding: 0, marginBottom: 6, fontSize: 13 }}>
                  {'\u2190'} Change Class
                </button>
                <h1 style={{ margin: 0, fontSize: 22, color: '#0b1c47' }}>{selectedCourse?.title}</h1>
              </div>
              <div style={{ display: 'flex', gap: 10 }}>
                <span style={{ background: '#ecfdf5', color: '#047857', border: '1px solid #a7f3d0', padding: '6px 14px', borderRadius: 99, fontWeight: 800, fontSize: 13 }}>
                  {'\u25CF'} {onlineStudents.length} Online Now
                </span>
                <span style={{ background: '#f1f5f9', color: '#475569', border: '1px solid #cbd5e1', padding: '6px 14px', borderRadius: 99, fontWeight: 700, fontSize: 13 }}>
                  {students.length} Enrolled
                </span>
              </div>
            </div>

            {activeSession && (
              <div style={{ background: 'linear-gradient(135deg,#0b1c47,#1546b8)', color: '#fff', borderRadius: 16, padding: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
                <div>
                  <span style={{ background: '#ef4444', color: '#fff', fontSize: 11, fontWeight: 800, padding: '3px 10px', borderRadius: 99 }}>LIVE NOW</span>
                  <h2 style={{ margin: '8px 0 4px', fontSize: 18 }}>{activeSession.title}</h2>
                  <div style={{ fontSize: 12.5, color: 'rgba(226,232,240,.85)' }}>Host: {activeSession.hostName}</div>
                </div>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <a href={`/meet/${activeSession.id}`} target="_blank" rel="noopener noreferrer" style={{ background: '#22c55e', color: '#fff', padding: '10px 18px', borderRadius: 10, fontWeight: 800, textDecoration: 'none', fontSize: 13.5 }}>
                    Enter Live Room {'\u2192'}
                  </a>
                  {canHost && (
                    <button type="button" disabled={busy} onClick={() => setStatus(activeSession.id, 'ended')} style={{ background: 'rgba(255,255,255,.15)', color: '#fff', border: '1px solid rgba(255,255,255,.3)', padding: '10px 16px', borderRadius: 10, fontWeight: 700, cursor: 'pointer' }}>
                      End Session
                    </button>
                  )}
                </div>
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(320px,1fr))', gap: 20 }}>
              {/* Online Students List */}
              <section style={{ background: '#fff', border: '1px solid #dbe4f2', borderRadius: 16, padding: 20 }}>
                <h2 style={{ margin: '0 0 14px', fontSize: 16, color: '#0b1c47' }}>Step 2: Online Students ({onlineStudents.length})</h2>
                {onlineStudents.length === 0 ? (
                  <p style={{ color: '#64748b', fontSize: 13.5, margin: '0 0 16px' }}>No enrolled students currently online in this class.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16 }}>
                    {onlineStudents.map((s) => (
                      <div key={s.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', borderRadius: 10, background: '#ecfdf5', border: '1px solid #a7f3d0' }}>
                        <div>
                          <div style={{ fontWeight: 700, fontSize: 13.5, color: '#064e3b' }}>{s.name}</div>
                          <div style={{ fontSize: 12, color: '#047857' }}>{s.email}</div>
                        </div>
                        <span style={{ fontSize: 11.5, fontWeight: 800, color: s.inRoom ? '#1d4ed8' : '#059669', background: s.inRoom ? '#dbeafe' : 'transparent', padding: s.inRoom ? '3px 8px' : 0, borderRadius: 99 }}>
                          {s.inRoom ? '\u25CF In Live Room' : '\u25CF Online'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <h3 style={{ margin: '12px 0 10px', fontSize: 13.5, color: '#64748b' }}>Offline Enrolled Students ({offlineStudents.length})</h3>
                {offlineStudents.length === 0 ? (
                  <p style={{ color: '#94a3b8', fontSize: 12.5, margin: 0 }}>None</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 220, overflowY: 'auto' }}>
                    {offlineStudents.map((s) => (
                      <div key={s.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 12px', borderRadius: 8, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: 13, color: '#334155' }}>{s.name}</div>
                          <div style={{ fontSize: 11.5, color: '#64748b' }}>{s.email}</div>
                        </div>
                        <span style={{ fontSize: 11, color: '#94a3b8', fontWeight: 600 }}>Offline</span>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Step 3: Start Live Session */}
              <section style={{ background: '#fff', border: '1px solid #dbe4f2', borderRadius: 16, padding: 20 }}>
                <h2 style={{ margin: '0 0 14px', fontSize: 16, color: '#0b1c47' }}>Step 3: Go Live</h2>
                {canHost ? (
                  <form onSubmit={handleGoLive} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12.5, fontWeight: 700, color: '#334155' }}>
                      Session Title
                      <input value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="e.g. Week 1 Live Q&A" style={{ border: '1px solid #cbd5e1', borderRadius: 10, padding: '10px 12px', fontSize: 13.5 }} />
                    </label>
                    <div style={{ fontSize: 12.5, color: '#64748b', background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 10, padding: '10px 12px', fontWeight: 600 }}>
                      Runs natively inside Universal LMS (WebRTC Video, Audio, Screen Share, Live Chat &amp; Hand Raise — no external app needed).
                    </div>
                    <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12.5, fontWeight: 700, color: '#334155' }}>
                      Note for Students (optional)
                      <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Topics to cover today..." style={{ border: '1px solid #cbd5e1', borderRadius: 10, padding: '10px 12px', fontSize: 13.5 }} />
                    </label>
                    <button type="submit" disabled={busy} style={{ border: 0, borderRadius: 10, padding: '12px 16px', fontSize: 14, fontWeight: 800, color: '#fff', background: 'linear-gradient(135deg,#0b1c47,#1546b8)', cursor: 'pointer' }}>
                      {busy ? 'Starting\u2026' : 'Go Live Now \u2192'}
                    </button>
                  </form>
                ) : (
                  <p style={{ color: '#64748b', fontSize: 13.5 }}>Only Super Admin or Instructor can start a live class.</p>
                )}

                {sessions.length > 0 && (
                  <div style={{ marginTop: 20, paddingTop: 16, borderTop: '1px solid #e2e8f0' }}>
                    <h3 style={{ margin: '0 0 10px', fontSize: 13.5, color: '#334155' }}>Recent Sessions</h3>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {sessions.map((s) => (
                        <div key={s.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 10px', borderRadius: 8, background: '#f8fafc', border: '1px solid #e2e8f0', gap: 8 }}>
                          <div>
                            <div style={{ fontWeight: 700, fontSize: 13 }}>{s.title}</div>
                            <div style={{ fontSize: 11.5, color: '#64748b' }}>{s.status.toUpperCase()} {'\u00B7'} {s.when}</div>
                          </div>
                          <a href={`/meet/${s.id}`} target="_blank" rel="noopener noreferrer" style={{ fontSize: 12, fontWeight: 700, color: '#1546b8', textDecoration: 'none' }}>Open</a>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
