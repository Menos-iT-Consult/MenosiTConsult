'use client';

import { useEffect, useState } from 'react';
import { apiFetch } from '../api';
import { toast } from '../ui';

const EMPTY_POSTING = {
  title: '',
  type: 'job',
  department: '',
  location: '',
  employmentType: 'Full-time',
  summary: '',
  description: '',
  requirements: '',
  deadline: '',
  status: 'draft',
};

const APPLICATION_STATUSES = [
  ['new', 'New'],
  ['reviewing', 'Reviewing'],
  ['shortlisted', 'Shortlisted'],
  ['rejected', 'Rejected'],
  ['passed', 'Passed interview'],
  ['failed', 'Failed interview'],
];

function displayDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString();
}

export default function CareersView() {
  const [tab, setTab] = useState('postings');
  const [postings, setPostings] = useState(null);
  const [applications, setApplications] = useState(null);
  const [applicationFilter, setApplicationFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState('');
  const [form, setForm] = useState(EMPTY_POSTING);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadPostings();
  }, []);

  useEffect(() => {
    if (tab === 'applications' && applications === null) loadApplications();
  }, [tab, applications]);

  async function loadPostings() {
    setPostings(null);
    try {
      const response = await apiFetch('/api/manage/careers');
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not load career postings.');
      setPostings(result);
    } catch (error) {
      if (!(error && error.auth)) {
        setPostings([]);
        toast(error.message || 'Could not load career postings.', 'error');
      }
    }
  }

  async function loadApplications() {
    setApplications(null);
    try {
      const response = await apiFetch('/api/manage/careers/applications');
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not load career applications.');
      setApplications(result);
    } catch (error) {
      if (!(error && error.auth)) {
        setApplications([]);
        toast(error.message || 'Could not load career applications.', 'error');
      }
    }
  }

  function openNew() {
    setEditingId('');
    setForm(EMPTY_POSTING);
    setModalOpen(true);
  }

  function openEdit(posting) {
    setEditingId(posting.id);
    setForm({
      title: posting.title || '',
      type: posting.type || 'job',
      department: posting.department || '',
      location: posting.location || '',
      employmentType: posting.employmentType || 'Full-time',
      summary: posting.summary || '',
      description: posting.description || '',
      requirements: posting.requirements || '',
      deadline: posting.deadline || '',
      status: posting.status || 'draft',
    });
    setModalOpen(true);
  }

  async function savePosting(event) {
    event.preventDefault();
    setSaving(true);
    try {
      const response = await apiFetch(editingId
        ? `/api/manage/careers/${encodeURIComponent(editingId)}`
        : '/api/manage/careers', {
        method: editingId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not save career posting.');
      toast(editingId ? 'Career posting updated.' : 'Career posting created.');
      setModalOpen(false);
      setEditingId('');
      setForm(EMPTY_POSTING);
      await loadPostings();
    } catch (error) {
      if (!(error && error.auth)) toast(error.message || 'Could not save career posting.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function setPostingStatus(posting, status) {
    try {
      const response = await apiFetch(`/api/manage/careers/${encodeURIComponent(posting.id)}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not update posting status.');
      toast(`Posting ${status}.`);
      await loadPostings();
    } catch (error) {
      if (!(error && error.auth)) toast(error.message || 'Could not update posting status.', 'error');
    }
  }

  async function deletePosting(posting) {
    if (!window.confirm(`Delete “${posting.title}” and all applications attached to it? This cannot be undone.`)) return;
    try {
      const response = await apiFetch(`/api/manage/careers/${encodeURIComponent(posting.id)}`, { method: 'DELETE' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not delete the posting.');
      toast('Posting and its applications deleted.');
      setApplications(null);
      await loadPostings();
    } catch (error) {
      if (!(error && error.auth)) toast(error.message || 'Could not delete the posting.', 'error');
    }
  }

  async function updateApplicationStatus(application, status) {
    try {
      const response = await apiFetch(`/api/manage/careers/applications/${encodeURIComponent(application.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not update application status.');
      setApplications((current) => current.map((item) => item.id === application.id
        ? { ...item, status }
        : item));
    } catch (error) {
      if (!(error && error.auth)) toast(error.message || 'Could not update application status.', 'error');
    }
  }

  async function deleteApplication(application) {
    if (!window.confirm(`Delete the application from ${application.name}, including any uploaded resume?`)) return;
    try {
      const response = await apiFetch(`/api/manage/careers/applications/${encodeURIComponent(application.id)}`, {
        method: 'DELETE',
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not delete application.');
      setApplications((current) => current.filter((item) => item.id !== application.id));
      setPostings((current) => current
        ? current.map((posting) => posting.id === application.postingId
          ? { ...posting, applicationCount: Math.max(0, (posting.applicationCount || 0) - 1) }
          : posting)
        : current);
      if (applications?.filter((item) => item.postingId === application.postingId).length === 1) {
        setApplicationFilter('all');
      }
      toast('Application and any uploaded resume deleted.');
    } catch (error) {
      if (!(error && error.auth)) toast(error.message || 'Could not delete application.', 'error');
    }
  }

  const groupedApplications = (() => {
    if (!applications) return [];
    const groups = new Map();

    applications.forEach((application) => {
      const postingId = application.postingId || '';
      if (!groups.has(postingId)) {
        groups.set(postingId, {
          postingId,
          postingTitle: application.postingTitle || 'Other opportunities',
          applications: [],
        });
      }
      groups.get(postingId).applications.push(application);
    });

    return [...groups.values()]
      .filter((group) => applicationFilter === 'all' || group.postingId === applicationFilter)
      .map((group) => ({
        ...group,
        applications: group.applications.sort(
          (a, b) => new Date(a.submittedAt).getTime() - new Date(b.submittedAt).getTime()
        ),
      }))
      .sort((a, b) => a.postingTitle.localeCompare(b.postingTitle));
  })();
  const totalApplicationCount = applications?.length || 0;
  const applicationCountsByPosting = new Map();
  applications?.forEach((application) => {
    applicationCountsByPosting.set(
      application.postingId,
      (applicationCountsByPosting.get(application.postingId) || 0) + 1
    );
  });

  return (
    <section className="section" id="section-careers">
      <div className="section-header">
        <div>
          <h3>Careers</h3>
          <p>Publish jobs and internships, then review and manage candidate applications.</p>
        </div>
        {tab === 'postings' && (
          <button className="btn btn-primary" type="button" onClick={openNew}>+ New opportunity</button>
        )}
      </div>
      <div className="action-btns" role="tablist" aria-label="Careers management">
        <button className={`btn btn-sm ${tab === 'postings' ? 'btn-primary' : 'btn-secondary'}`} role="tab" aria-selected={tab === 'postings'} type="button" onClick={() => setTab('postings')}>Job postings</button>
        <button className={`btn btn-sm ${tab === 'applications' ? 'btn-primary' : 'btn-secondary'}`} role="tab" aria-selected={tab === 'applications'} type="button" onClick={() => setTab('applications')}>
          Applications{applications ? ` (${totalApplicationCount})` : ''}
        </button>
      </div>

      {tab === 'postings' ? (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr><th>Opportunity</th><th>Type</th><th>Applicants</th><th>Location</th><th>Deadline</th><th>Status</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {postings === null ? (
                <tr><td colSpan="7" className="empty-row">Loading opportunities…</td></tr>
              ) : postings.length === 0 ? (
                <tr><td colSpan="7" className="empty-row">No career opportunities yet.</td></tr>
              ) : postings.map((posting) => (
                <tr key={posting.id}>
                  <td><strong>{posting.title}</strong>{posting.department && <><br /><small>{posting.department}</small></>}</td>
                  <td>{posting.type === 'internship' ? 'Internship' : 'Job'}</td>
                  <td><span className="career-applicant-count">{posting.applicationCount || 0}</span></td>
                  <td>{posting.location}</td>
                  <td>{displayDate(posting.deadline)}</td>
                  <td><span className={`status-pill ${posting.status === 'published' ? 'pill-published' : 'pill-draft'}`}>{posting.status}</span></td>
                  <td>
                    <div className="action-btns">
                      <button className="btn btn-sm btn-secondary" type="button" onClick={() => openEdit(posting)}>Edit</button>
                      {posting.status !== 'published' && (
                        <button className="btn btn-sm btn-secondary" type="button" onClick={() => setPostingStatus(posting, 'published')}>Publish</button>
                      )}
                      {posting.status === 'published' && (
                        <button className="btn btn-sm btn-secondary" type="button" onClick={() => setPostingStatus(posting, 'closed')}>Close</button>
                      )}
                      {posting.status !== 'draft' && (
                        <button className="btn btn-sm btn-secondary" type="button" onClick={() => setPostingStatus(posting, 'draft')}>Unpublish</button>
                      )}
                      <button className="btn btn-sm btn-danger" type="button" onClick={() => deletePosting(posting)}>Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="ap-stack">
          <p className="muted-text">Candidate information and optional resumes are retained for up to 12 months after a role closes.</p>
          {applications === null ? <p>Loading applications…</p> : applications.length ? (
            <>
              <label className="career-applicant-filter">
                Filter applicants by job
                <select
                  value={applicationFilter}
                  onChange={(event) => setApplicationFilter(event.target.value)}
                >
                  <option value="all">All jobs ({totalApplicationCount})</option>
                  {(postings || []).map((posting) => (
                    <option key={posting.id} value={posting.id}>
                      {posting.title} ({applicationCountsByPosting.get(posting.id) || 0})
                    </option>
                  ))}
                </select>
              </label>
              {groupedApplications.map((group) => (
                <section className="career-applicant-group" key={group.postingId || 'unassigned'}>
                  <header className="career-applicant-group-heading">
                    <h4>{group.postingTitle}</h4>
                    <span>{group.applications.length} {group.applications.length === 1 ? 'applicant' : 'applicants'}</span>
                  </header>
                  {group.applications.map((application, index) => (
                    <article className="ap-card career-applicant-card" key={application.id}>
                      <div className="career-applicant-number" aria-label={`Applicant ${index + 1}`}>
                        {index + 1}
                      </div>
                      <div className="career-applicant-details">
                        <div className="ap-card-heading">
                          <div>
                            <h4>{application.name}</h4>
                            <p>Applicant #{index + 1} · Submitted {displayDate(application.submittedAt)}</p>
                          </div>
                          <select
                            aria-label={`Application status for ${application.name}`}
                            value={application.status}
                            onChange={(event) => updateApplicationStatus(application, event.target.value)}
                          >
                            {APPLICATION_STATUSES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                          </select>
                        </div>
                        <p><a href={`mailto:${encodeURIComponent(application.email)}`}>{application.email}</a>{application.phone ? ` · ${application.phone}` : ''}</p>
                        {application.coverLetter && <details><summary>Cover letter or message</summary><p style={{ whiteSpace: 'pre-wrap' }}>{application.coverLetter}</p></details>}
                        <div className="action-btns">
                          {application.hasResume && (
                            <a className="btn btn-sm btn-secondary" href={`/api/manage/careers/applications/${encodeURIComponent(application.id)}/resume`}>Download resume ({application.resumeFilename})</a>
                          )}
                          <button className="btn btn-sm btn-danger" type="button" onClick={() => deleteApplication(application)}>Delete application</button>
                        </div>
                      </div>
                    </article>
                  ))}
                </section>
              ))}
            </>
          ) : <div className="empty-row">No applications received yet.</div>}
        </div>
      )}

      {modalOpen && (
        <div className="modal">
          <button className="modal-overlay" type="button" aria-label="Close opportunity editor" onClick={() => setModalOpen(false)} />
          <form className="modal-dialog modal-large" onSubmit={savePosting}>
            <div className="modal-header">
              <h3>{editingId ? 'Edit opportunity' : 'New opportunity'}</h3>
              <button className="modal-close" type="button" onClick={() => setModalOpen(false)} aria-label="Close">&times;</button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label htmlFor="career-title">Title *</label>
                <input id="career-title" maxLength={160} required value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} />
              </div>
              <div className="form-row">
                <div className="form-group flex-1">
                  <label htmlFor="career-type">Opportunity type *</label>
                  <select id="career-type" value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value })}>
                    <option value="job">Job</option><option value="internship">Internship</option>
                  </select>
                </div>
                <div className="form-group flex-1">
                  <label htmlFor="career-department">Department</label>
                  <input id="career-department" maxLength={120} value={form.department} onChange={(event) => setForm({ ...form, department: event.target.value })} />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group flex-1">
                  <label htmlFor="career-location">Location *</label>
                  <input id="career-location" maxLength={120} required value={form.location} onChange={(event) => setForm({ ...form, location: event.target.value })} />
                </div>
                <div className="form-group flex-1">
                  <label htmlFor="career-employment">Employment type *</label>
                  <input id="career-employment" maxLength={80} required placeholder="Full-time, Part-time, Hybrid…" value={form.employmentType} onChange={(event) => setForm({ ...form, employmentType: event.target.value })} />
                </div>
                <div className="form-group flex-1">
                  <label htmlFor="career-deadline">Application deadline</label>
                  <input id="career-deadline" type="date" value={form.deadline} onChange={(event) => setForm({ ...form, deadline: event.target.value })} />
                </div>
              </div>
              <div className="form-group">
                <label htmlFor="career-summary">Short summary *</label>
                <textarea id="career-summary" maxLength={300} rows={2} required value={form.summary} onChange={(event) => setForm({ ...form, summary: event.target.value })} />
              </div>
              <div className="form-group">
                <label htmlFor="career-description">Description *</label>
                <textarea id="career-description" maxLength={8000} rows={6} required value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
              </div>
              <div className="form-group">
                <label htmlFor="career-requirements">Requirements or qualifications</label>
                <textarea id="career-requirements" maxLength={5000} rows={5} value={form.requirements} onChange={(event) => setForm({ ...form, requirements: event.target.value })} />
              </div>
              <div className="form-group">
                <label htmlFor="career-status">Status</label>
                <select id="career-status" value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}>
                  <option value="draft">Draft</option><option value="published">Published</option><option value="closed">Closed</option>
                </select>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" type="button" onClick={() => setModalOpen(false)}>Cancel</button>
              <button className="btn btn-primary" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save opportunity'}</button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
