'use client';

import { useEffect, useRef, useState } from 'react';
import { apiFetch, uploadImageFile } from '../api';
import { toast } from '../ui';
import ImagePicker from '../ImagePicker';

const EMPTY_FORM = {
  name: '',
  role: '',
  bio: '',
  initials: '',
  hue: '210',
  tags: '',
  sortOrder: '0',
  status: 'published',
};

export default function TeamView({ refreshSignal }) {
  const [members, setMembers] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [currentId, setCurrentId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const pickerRef = useRef(null);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshSignal]);

  useEffect(() => {
    if (!modalOpen) return undefined;
    function onKey(event) {
      if (event.key === 'Escape') close();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modalOpen]);

  useEffect(() => {
    if (!modalOpen || !pickerRef.current) return;
    const member = currentId ? members?.find((item) => item.id === currentId) : null;
    pickerRef.current.set(member?.image || '');
  }, [modalOpen, currentId, members]);

  async function load() {
    setMembers(null);
    setLoadError(false);
    try {
      const response = await apiFetch('/api/manage/team');
      if (!response.ok) throw new Error('Failed to load team members.');
      const data = await response.json();
      if (!Array.isArray(data)) throw new Error('Team data is unavailable.');
      setMembers(data);
    } catch (error) {
      if (!(error && error.auth)) {
        setMembers([]);
        setLoadError(true);
        console.error('loadTeamMembers error:', error);
      }
    }
  }

  function openNew() {
    setCurrentId(null);
    setForm(EMPTY_FORM);
    pickerRef.current?.reset();
    setModalOpen(true);
  }

  function openEdit(member) {
    setCurrentId(member.id);
    setForm({
      name: member.name || '',
      role: member.role || '',
      bio: member.bio || '',
      initials: member.initials || '',
      hue: String(member.hue ?? 210),
      tags: Array.isArray(member.tags) ? member.tags.join('\n') : '',
      sortOrder: String(member.sortOrder ?? 0),
      status: member.status === 'draft' ? 'draft' : 'published',
    });
    pickerRef.current?.set(member.image || '');
    setModalOpen(true);
  }

  function close() {
    setModalOpen(false);
    setCurrentId(null);
    setForm(EMPTY_FORM);
  }

  async function save() {
    const payload = {
      ...form,
      name: form.name.trim(),
      role: form.role.trim(),
      bio: form.bio.trim(),
      initials: form.initials.trim(),
      hue: Number(form.hue),
      sortOrder: Number(form.sortOrder),
      tags: form.tags.split(/[\n,]/).map((tag) => tag.trim()).filter(Boolean),
    };
    if (!payload.name || !payload.role) {
      toast('Name and role/title are required.', 'error');
      return;
    }
    setSaving(true);
    try {
      if (pickerRef.current?.pendingFile()) {
        payload.image = await uploadImageFile(pickerRef.current.pendingFile());
      } else if (pickerRef.current?.isRemoved()) {
        payload.image = '';
      }
      const response = await apiFetch(
        currentId ? `/api/manage/team/${currentId}` : '/api/manage/team',
        {
          method: currentId ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      );
      if (!response.ok) {
        const result = await response.json();
        toast(result.error || 'Failed to save team member.', 'error');
        return;
      }
      toast(currentId ? 'Team member updated.' : 'Team member added.');
      close();
      load();
    } catch (error) {
      if (!(error && error.auth)) toast(error.message || 'Network error.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(member) {
    const status = member.status === 'published' ? 'draft' : 'published';
    try {
      const response = await apiFetch(`/api/manage/team/${member.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (!response.ok) {
        const result = await response.json();
        toast(result.error || 'Failed to update status.', 'error');
        return;
      }
      toast(status === 'published' ? 'Team member published.' : 'Team member unpublished.');
      load();
    } catch (error) {
      if (!(error && error.auth)) toast('Network error.', 'error');
    }
  }

  async function remove(member) {
    if (!confirm(`Delete ${member.name}? This cannot be undone.`)) return;
    try {
      const response = await apiFetch(`/api/manage/team/${member.id}`, { method: 'DELETE' });
      if (!response.ok) {
        const result = await response.json();
        toast(result.error || 'Failed to delete team member.', 'error');
        return;
      }
      toast('Team member deleted.');
      load();
    } catch (error) {
      if (!(error && error.auth)) toast('Network error.', 'error');
    }
  }

  function set(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  return (
    <section id="section-team" className="section">
      <div className="section-header">
        <h3>About Page Team</h3>
        <button className="btn btn-primary" type="button" onClick={openNew}>
          + New Team Member
        </button>
      </div>
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Display order</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {members === null ? (
              <tr><td colSpan="4" className="empty-row">Loading...</td></tr>
            ) : loadError ? (
              <tr><td colSpan="4" className="empty-row">Failed to load team members.</td></tr>
            ) : members.length === 0 ? (
              <tr><td colSpan="4" className="empty-row">No team members yet. Add one to show it on the About page.</td></tr>
            ) : members.map((member) => (
              <tr key={member.id}>
                <td>
                  <strong>{member.name}</strong>
                  <br />
                  <small style={{ opacity: 0.65 }}>{member.role}</small>
                </td>
                <td>{member.sortOrder}</td>
                <td>
                  <span className={`status-pill ${member.status === 'published' ? 'pill-published' : 'pill-draft'}`}>
                    {member.status}
                  </span>
                </td>
                <td>
                  <div className="action-btns">
                    <button className="btn btn-sm btn-secondary" type="button" onClick={() => toggleStatus(member)}>
                      {member.status === 'published' ? 'Unpublish' : 'Publish'}
                    </button>
                    <button className="btn btn-sm btn-secondary" type="button" onClick={() => openEdit(member)}>
                      Edit
                    </button>
                    <button className="btn btn-sm btn-danger" type="button" onClick={() => remove(member)}>
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="modal">
          <div className="modal-overlay" onClick={close} />
          <div className="modal-dialog modal-large">
            <div className="modal-header">
              <h3>{currentId ? 'Edit Team Member' : 'New Team Member'}</h3>
              <button className="modal-close" type="button" onClick={close}>&times;</button>
            </div>
            <div className="modal-body">
              <div className="form-row">
                <div className="form-group flex-1">
                  <label>Name *</label>
                  <input value={form.name} maxLength="120" onChange={(event) => set('name', event.target.value)} required />
                </div>
                <div className="form-group flex-1">
                  <label>Role / title *</label>
                  <input value={form.role} maxLength="120" onChange={(event) => set('role', event.target.value)} required />
                </div>
              </div>
              <div className="form-group">
                <label>Bio</label>
                <textarea rows="4" maxLength="1200" value={form.bio} onChange={(event) => set('bio', event.target.value)} />
              </div>
              <div className="form-row">
                <div className="form-group flex-1">
                  <label>Initials (shown when no photo is set)</label>
                  <input value={form.initials} maxLength="4" onChange={(event) => set('initials', event.target.value)} />
                </div>
                <div className="form-group flex-1">
                  <label>Avatar color hue (0–359)</label>
                  <input type="number" min="0" max="359" value={form.hue} onChange={(event) => set('hue', event.target.value)} />
                </div>
                <div className="form-group flex-1">
                  <label>Display order</label>
                  <input type="number" min="0" max="10000" value={form.sortOrder} onChange={(event) => set('sortOrder', event.target.value)} />
                </div>
                <div className="form-group flex-1">
                  <label>Status</label>
                  <select value={form.status} onChange={(event) => set('status', event.target.value)}>
                    <option value="published">Published</option>
                    <option value="draft">Draft</option>
                  </select>
                </div>
              </div>
              <div className="form-group">
                <label>Skills / tags (one per line)</label>
                <textarea rows="3" value={form.tags} onChange={(event) => set('tags', event.target.value)} />
              </div>
              <div className="form-group">
                <label>Profile photo</label>
                <ImagePicker ref={pickerRef} label="Choose photo" alt="Profile photo preview" />
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" type="button" onClick={close}>Cancel</button>
              <button className="btn btn-primary" type="button" onClick={save} disabled={saving}>
                {saving ? 'Saving...' : 'Save Team Member'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
