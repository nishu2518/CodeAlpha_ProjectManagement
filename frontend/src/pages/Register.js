import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.password.length < 6) { setError('Password must be at least 6 characters'); return; }
    setError(''); setLoading(true);
    try {
      await register(form.name, form.email, form.password);
      navigate('/dashboard');
    } catch (err) {
      setError(err.code === 'auth/email-already-in-use' ? 'Email already in use' : 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={s.page}>
      <div style={s.card}>
        <div style={s.logo}>📋 TaskFlow</div>
        <h2 style={s.title}>Create account</h2>
        <form onSubmit={handleSubmit}>
          {[
            { key: 'name', label: 'Full Name', type: 'text', placeholder: 'John Doe' },
            { key: 'email', label: 'Email', type: 'email', placeholder: 'you@example.com' },
            { key: 'password', label: 'Password', type: 'password', placeholder: 'Min. 6 characters' },
          ].map(f => (
            <div key={f.key} style={s.field}>
              <label style={s.label}>{f.label}</label>
              <input style={s.input} type={f.type} placeholder={f.placeholder}
                value={form[f.key]} onChange={e => setForm({ ...form, [f.key]: e.target.value })} required />
            </div>
          ))}
          {error && <p style={s.error}>{error}</p>}
          <button style={s.btn} type="submit" disabled={loading}>
            {loading ? 'Creating...' : 'Create Account'}
          </button>
        </form>
        <p style={s.foot}>Already have an account? <Link to="/login" style={s.link}>Sign in</Link></p>
      </div>
    </div>
  );
}

const s = {
  page: { minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f4f5f7' },
  card: { background: '#fff', padding: '36px', borderRadius: '8px', boxShadow: '0 1px 3px rgba(0,0,0,.12)', width: '360px' },
  logo: { fontSize: '1.4rem', fontWeight: 700, color: '#0052cc', marginBottom: '20px' },
  title: { fontSize: '1.3rem', fontWeight: 600, marginBottom: '20px', color: '#172b4d' },
  field: { marginBottom: '14px' },
  label: { display: 'block', fontSize: '0.82rem', fontWeight: 500, color: '#5e6c84', marginBottom: '5px' },
  input: { width: '100%', padding: '8px 10px', border: '1px solid #dfe1e6', borderRadius: '4px', fontSize: '0.9rem', outline: 'none', color: '#172b4d' },
  error: { color: '#de350b', fontSize: '0.82rem', marginBottom: '10px', background: '#ffebe6', padding: '8px', borderRadius: '4px' },
  btn: { width: '100%', padding: '9px', background: '#0052cc', color: '#fff', border: 'none', borderRadius: '4px', fontWeight: 600, cursor: 'pointer', fontSize: '0.9rem' },
  foot: { textAlign: 'center', marginTop: '16px', fontSize: '0.85rem', color: '#5e6c84' },
  link: { color: '#0052cc', textDecoration: 'none', fontWeight: 500 },
};
