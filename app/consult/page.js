import { need } from '@/lib/auth';
import { all, get } from '@/lib/db';
import { consult, advise } from '../actions';

export default async function ConsultPage() {
  const u = await need();
  const staff = ['super', 'instructor'].includes(u.role);
  const requests = await all('consult', staff ? {} : { uid: u.id });
  const requestsWithNames = await Promise.all(requests.map(async (request) => ({
    ...request,
    clientName: staff ? (await get('user', request.uid))?.name : undefined,
  })));

  return (
    <>
      <section className="page-header">
        <div className="container">
          <h1>Online Business Consultancy Portal</h1>
          <p>
            Submit strategic advisory requests, schedule virtual diagnostic sessions, upload corporate documents, and receive deliverables online.
          </p>
        </div>
      </section>

      <div className="page-shell">
        <div className="container grid-2">
          <form className="card" action={consult}>
            <h2 style={{ margin: '0 0 6px', color: 'var(--navy)', fontSize: '1.3rem' }}>
              New Consultancy Request
            </h2>
            <p style={{ margin: '0 0 18px', color: 'var(--muted)', fontSize: 13.5 }}>
              Backed by Universal’s track record of advising 168+ public, private, and NGO organizations.
            </p>

            <div className="field">
              <label htmlFor="consult-service">Consultancy Service Area</label>
              <select id="consult-service" name="service">
                {[
                  'Organizational Design',
                  'Strategic Plan',
                  'ERP Implementation',
                  'Proposal Writing',
                  'HR Management',
                  'Other',
                ].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="consult-details">Scope &amp; Requirements</label>
              <textarea
                id="consult-details"
                name="details"
                rows={4}
                placeholder="Describe your organizational challenge, goals, and timeline..."
                required
              />
            </div>

            <div className="field">
              <label htmlFor="consult-when">Preferred Virtual Diagnostic Time</label>
              <input id="consult-when" type="datetime-local" name="when" />
            </div>

            <div className="field">
              <label htmlFor="consult-doc">Corporate Document (PDF, DOCX, XLSX)</label>
              <input id="consult-doc" type="file" name="doc" />
            </div>

            <button type="submit" className="btn btn-orange" style={{ width: '100%' }}>
              Submit Consultancy Request
            </button>
          </form>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <h2 style={{ margin: 0, color: 'var(--navy)', fontSize: '1.3rem' }}>
              {staff ? 'All Client Requests' : 'Your Advisory Requests'}
            </h2>
            {requests.length === 0 && (
              <div className="card">
                <p style={{ margin: 0, color: 'var(--muted)' }}>
                  No consultancy requests submitted yet.
                </p>
              </div>
            )}
            {requestsWithNames.map((c) => (
              <div className="card" key={c.id}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                  <strong style={{ color: 'var(--navy)', fontSize: '1.05rem' }}>{c.service}</strong>
                  <span className={`pill ${c.status === 'delivered' ? 'pill-approved' : c.status === 'scheduled' ? 'pill-blue' : 'pill-pending'}`}>
                    {c.status}
                  </span>
                </div>
                {staff && (
                  <p style={{ margin: '0 0 6px', fontSize: 12.5, color: 'var(--royal)', fontWeight: 700 }}>
                    Client: {c.clientName}
                  </p>
                )}
                <p style={{ margin: '0 0 10px', color: 'var(--ink-secondary)', fontSize: 14 }}>{c.details}</p>
                {(c.when || c.note) && (
                  <p style={{ margin: '0 0 12px', fontSize: 13, color: 'var(--muted)' }}>
                    {c.when && <>Session: {c.when} </>}
                    {c.note && <>• {c.note}</>}
                  </p>
                )}
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  {c.link && /^https:/.test(c.link) && (
                    <a href={c.link} className="btn btn-royal btn-sm">Join Virtual Session</a>
                  )}
                  {c.doc && (
                    <a href={`/files/${c.doc}`} className="btn btn-outline btn-sm">Client Document</a>
                  )}
                  {c.deliverable && (
                    <a href={`/files/${c.deliverable}`} className="btn btn-orange btn-sm">Advisory Deliverable</a>
                  )}
                </div>

                {staff && (
                  <form action={advise} style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid var(--line)' }}>
                    <input type="hidden" name="id" value={c.id} />
                    <div className="grid-2" style={{ gap: 10 }}>
                      <div className="field">
                        <label>Status</label>
                        <select name="status" defaultValue={c.status}>
                          <option>submitted</option>
                          <option>scheduled</option>
                          <option>delivered</option>
                        </select>
                      </div>
                      <div className="field">
                        <label>Session Time</label>
                        <input type="datetime-local" name="when" defaultValue={c.when} />
                      </div>
                    </div>
                    <div className="field">
                      <label>Meeting Link (https://)</label>
                      <input name="link" placeholder="https://meet.google.com/..." defaultValue={c.link} />
                    </div>
                    <div className="field">
                      <label>Advisor Note</label>
                      <textarea name="note" placeholder="Guidance or deliverable notes" defaultValue={c.note} />
                    </div>
                    <div className="field">
                      <label>Upload Advisory Deliverable</label>
                      <input type="file" name="file" />
                    </div>
                    <button type="submit" className="btn btn-royal btn-sm">Update Request</button>
                  </form>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
