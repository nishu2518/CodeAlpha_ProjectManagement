import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';

export default function Dashboard() {
  const { user, logout, getToken } = useAuth();
  const navigate = useNavigate();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ name: '', description: '' });
  const [creating, setCreating] = useState(false);

  const load = async () => {
    try {
      await getToken();
      const res = await axios.get('/api/projects');
      setProjects(res.data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const createProject = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      await getToken();
      const res = await axios.post('/api/projects', form);
      setProjects([...projects, res.data]);
      setShowModal(false);
      setForm({ name: '', description: '' });
    } catch (e) {
      alert('Failed to create project');
    } finally {
      setCreating(false);
    }
  };

  const handleLogout = async () => { await logout(); navigate('/login'); };

  const colors = ['#0052cc', '#00875a', '#de350b', '#ff8b00', '#6554c0', '#00b8d9'];

  return (
    <div style={s.page}>
      {/* Navbar */}
      <nav style={s.nav}>
        <span style={s.logo}>📋 TaskFlow</span>
        <div style={s.navRight}>
          <span style={s.username}>👤 {user?.name}</span>
          <button style={s.logoutBtn} onClick={handleLogout}>Logout</button>
        </div>
      </nav>

      <div style={s.container}>
        <div style={s.header}>
          <div>
            <h1 style={s.title}>My Projects</h1>
            <p style={s.sub}>Manage your team projects and tasks</p>
          </div>
          <button style={s.newBtn} onClick={() => setShowModal(true)}>+ New Project</button>
        </div>

        {loading ? (
          <p style={s.loading}>Loading projects...</p>
        ) : projects.length === 0 ? (
          <div style={s.empty}>
            <div style={{ fontSize: '3rem', marginBottom: '12px' }}>📁</div>
            <p style={{ color: '#5e6c84', marginBottom: '16px' }}>No projects yet. Create your first one!</p>
            <button style={s.newBtn} onClick={() => setShowModal(true)}>+ Create Project</button>
          </div>
        ) : (
          <div style={s.grid}>
            {projects.map((p, i) => (
              <Link to={`/project/${p.id}`} key={p.id} style={s.card}>
                <div style={s.cardTop(colors[i % colors.length])}>
                  <span style={s.cardInitial}>{p.name.charAt(0).toUpperCase()}</span>
                </div>
                <div style={s.cardBody}>
                  <h3 style={s.cardTitle}>{p.name}</h3>
                  <p style={s.cardDesc}>{p.description || 'No description'}</p>
                  <p style={s.cardMeta}>👥 {p.members?.length || 1} member{p.members?.length !== 1 ? 's' : ''}</p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Create Project Modal */}
      {showModal && (
        <div style={s.overlay}>
          <div style={s.modal}>
            <h3 style={s.modalTitle}>Create New Project</h3>
            <form onSubmit={createProject}>
              <div style={s.field}>
                <label style={s.label}>Project Name *</label>
                <input style={s.input} placeholder="e.g. Website Redesign"
                  value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required />
              </div>
              <div style={s.field}>
                <label style={s.label}>Description</label>
                <textarea style={{ ...s.input, height: '80px', resize: 'vertical' }}
                  placeholder="What is this project about?"
                  value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
              </div>
              <div style={s.modalBtns}>
                <button type="button" style={s.cancelBtn} onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" style={s.newBtn} disabled={creating}>
                  {creating ? 'Creating...' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

const s = {
  page: { minHeight: '100vh', background: '#f4f5f7' },
  nav: { background: '#0052cc', padding: '0 24px', height: '52px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' },
  logo: { color: '#fff', fontWeight: 700, fontSize: '1.1rem' },
  navRight: { display: 'flex', alignItems: 'center', gap: '16px' },
  username: { color: '#b3d4ff', fontSize: '0.85rem' },
  logoutBtn: { background: 'rgba(255,255,255,0.15)', border: 'none', color: '#fff', padding: '5px 12px', borderRadius: '4px', cursor: 'pointer', fontSize: '0.82rem' },
  container: { maxWidth: '1100px', margin: '0 auto', padding: '32px 24px' },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '28px' },
  title: { fontSize: '1.5rem', fontWeight: 700, color: '#172b4d', marginBottom: '4px' },
  sub: { color: '#5e6c84', fontSize: '0.88rem' },
  newBtn: { background: '#0052cc', color: '#fff', border: 'none', padding: '8px 16px', borderRadius: '4px', cursor: 'pointer', fontWeight: 600, fontSize: '0.88rem' },
  loading: { color: '#5e6c84', textAlign: 'center', padding: '40px' },
  empty: { textAlign: 'center', padding: '80px', background: '#fff', borderRadius: '8px', border: '1px solid #dfe1e6' },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '16px' },
  card: { background: '#fff', borderRadius: '8px', border: '1px solid #dfe1e6', textDecoration: 'none', overflow: 'hidden', transition: 'box-shadow 0.15s', display: 'block' },
  cardTop: (color) => ({ background: color, height: '80px', display: 'flex', alignItems: 'center', justifyContent: 'center' }),
  cardInitial: { color: '#fff', fontSize: '2rem', fontWeight: 700 },
  cardBody: { padding: '14px' },
  cardTitle: { color: '#172b4d', fontWeight: 600, fontSize: '0.95rem', marginBottom: '5px' },
  cardDesc: { color: '#5e6c84', fontSize: '0.8rem', marginBottom: '10px', lineHeight: 1.4 },
  cardMeta: { color: '#8993a4', fontSize: '0.75rem' },
  overlay: { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 },
  modal: { background: '#fff', borderRadius: '8px', padding: '28px', width: '420px', boxShadow: '0 8px 32px rgba(0,0,0,0.2)' },
  modalTitle: { fontSize: '1.1rem', fontWeight: 700, color: '#172b4d', marginBottom: '20px' },
  field: { marginBottom: '14px' },
  label: { display: 'block', fontSize: '0.82rem', fontWeight: 500, color: '#5e6c84', marginBottom: '5px' },
  input: { width: '100%', padding: '8px 10px', border: '1px solid #dfe1e6', borderRadius: '4px', fontSize: '0.88rem', outline: 'none', color: '#172b4d' },
  modalBtns: { display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '20px' },
  cancelBtn: { background: 'none', border: '1px solid #dfe1e6', color: '#5e6c84', padding: '7px 16px', borderRadius: '4px', cursor: 'pointer', fontSize: '0.88rem' },
};
