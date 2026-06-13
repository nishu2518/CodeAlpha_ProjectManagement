import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import { io } from 'socket.io-client';
import { useAuth } from '../context/AuthContext';

const COLUMNS = [
  { id: 'todo', label: '📝 To Do', color: '#dfe1e6' },
  { id: 'inprogress', label: '🔄 In Progress', color: '#deebff' },
  { id: 'review', label: '👀 In Review', color: '#fff0b3' },
  { id: 'done', label: '✅ Done', color: '#e3fcef' },
];

export default function Board() {
  const { id } = useParams();
  const { user, getToken } = useAuth();
  const navigate = useNavigate();
  const [project, setProject] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [showMemberModal, setShowMemberModal] = useState(false);
  const [selectedTask, setSelectedTask] = useState(null);
  const [taskForm, setTaskForm] = useState({ title: '', description: '', status: 'todo', assignedTo: '', assignedName: '', dueDate: '' });
  const [memberSearch, setMemberSearch] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [showNotifs, setShowNotifs] = useState(false);

  useEffect(() => {
    loadData();
    const socket = io('http://localhost:5002');
    socket.emit('join_project', id);
    if (user) socket.emit('join_user', user.uid);

    socket.on('task_created', (task) => setTasks(prev => [...prev, task]));
    socket.on('task_updated', (updated) => setTasks(prev => prev.map(t => t.id === updated.id ? { ...t, ...updated } : t)));
    socket.on('task_deleted', ({ id: tid }) => setTasks(prev => prev.filter(t => t.id !== tid)));
    socket.on('notification', (n) => setNotifications(prev => [n, ...prev]));

    return () => socket.disconnect();
  }, [id, user]);

  const loadData = async () => {
    try {
      await getToken();
      const [projRes, tasksRes, notifsRes] = await Promise.all([
        axios.get(`/api/projects/${id}`),
        axios.get(`/api/projects/${id}/tasks`),
        axios.get('/api/notifications'),
      ]);
      setProject(projRes.data);
      setTasks(tasksRes.data);
      setNotifications(notifsRes.data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const createTask = async (e) => {
    e.preventDefault();
    try {
      await getToken();
      await axios.post(`/api/projects/${id}/tasks`, taskForm);
      setShowTaskModal(false);
      setTaskForm({ title: '', description: '', status: 'todo', assignedTo: '', assignedName: '', dueDate: '' });
    } catch (e) {
      alert('Failed to create task');
    }
  };

  const moveTask = async (taskId, newStatus) => {
    setTasks(prev => prev.map(t => t.id === taskId ? { ...t, status: newStatus } : t));
    try {
      await getToken();
      await axios.put(`/api/projects/${id}/tasks/${taskId}`, { status: newStatus });
    } catch (e) {
      console.error(e);
    }
  };

  const deleteTask = async (taskId) => {
    if (!window.confirm('Delete this task?')) return;
    try {
      await getToken();
      await axios.delete(`/api/projects/${id}/tasks/${taskId}`);
    } catch (e) {
      alert('Failed to delete');
    }
  };

  const searchMembers = async (q) => {
    setMemberSearch(q);
    if (!q) { setSearchResults([]); return; }
    try {
      await getToken();
      const res = await axios.get(`/api/users/search?q=${q}`);
      setSearchResults(res.data);
    } catch (e) {}
  };

  const addMember = async (member) => {
    try {
      await getToken();
      await axios.post(`/api/projects/${id}/members`, { uid: member.uid, name: member.name });
      setProject(p => ({ ...p, members: [...(p.members || []), member.uid] }));
      setMemberSearch(''); setSearchResults([]);
      alert(`${member.name} added!`);
    } catch (e) {
      alert('Failed to add member');
    }
  };

  const markNotifRead = async (notifId) => {
    try {
      await getToken();
      await axios.put(`/api/notifications/${notifId}/read`);
      setNotifications(prev => prev.filter(n => n.id !== notifId));
    } catch (e) {}
  };

  const tasksByStatus = (status) => tasks.filter(t => t.status === status);

  if (loading) return <div style={s.loading}>Loading board...</div>;

  return (
    <div style={s.page}>
      {/* Header */}
      <div style={s.header}>
        <div style={s.headerLeft}>
          <Link to="/dashboard" style={s.back}>← Dashboard</Link>
          <div>
            <h1 style={s.title}>{project?.name}</h1>
            {project?.description && <p style={s.desc}>{project.description}</p>}
          </div>
        </div>
        <div style={s.headerRight}>
          {/* Notifications */}
          <div style={{ position: 'relative' }}>
            <button style={s.iconBtn} onClick={() => setShowNotifs(!showNotifs)}>
              🔔 {notifications.length > 0 && <span style={s.badge}>{notifications.length}</span>}
            </button>
            {showNotifs && (
              <div style={s.notifDropdown}>
                <p style={s.notifTitle}>Notifications</p>
                {notifications.length === 0 ? (
                  <p style={s.notifEmpty}>No new notifications</p>
                ) : notifications.map(n => (
                  <div key={n.id} style={s.notifItem} onClick={() => markNotifRead(n.id)}>
                    <p style={s.notifMsg}>{n.message}</p>
                    <span style={s.notifDismiss}>✕</span>
                  </div>
                ))}
              </div>
            )}
          </div>
          <button style={s.memberBtn} onClick={() => setShowMemberModal(true)}>👥 Members ({project?.members?.length})</button>
          <button style={s.addTaskBtn} onClick={() => setShowTaskModal(true)}>+ Add Task</button>
        </div>
      </div>

      {/* Kanban Board */}
      <div style={s.board}>
        {COLUMNS.map(col => (
          <div key={col.id} style={s.column}>
            <div style={s.colHeader(col.color)}>
              <span style={s.colLabel}>{col.label}</span>
              <span style={s.colCount}>{tasksByStatus(col.id).length}</span>
            </div>
            <div style={s.colBody}>
              {tasksByStatus(col.id).map(task => (
                <div key={task.id} style={s.card}>
                  <div style={s.cardTop2}>
                    <p style={s.cardTitle}>{task.title}</p>
                    <button style={s.delBtn} onClick={() => deleteTask(task.id)}>✕</button>
                  </div>
                  {task.description && <p style={s.cardDesc}>{task.description}</p>}
                  <div style={s.cardMeta}>
                    <span style={s.assignee}>👤 {task.assignedName}</span>
                    {task.dueDate && <span style={s.due}>📅 {task.dueDate}</span>}
                  </div>
                  <div style={s.cardActions}>
                    <button style={s.commentBtn} onClick={() => setSelectedTask(task)}>💬 Comments</button>
                    <select style={s.moveSelect} value={task.status}
                      onChange={e => moveTask(task.id, e.target.value)}>
                      {COLUMNS.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
                    </select>
                  </div>
                </div>
              ))}
              {tasksByStatus(col.id).length === 0 && (
                <p style={s.empty}>No tasks here</p>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Task Comment Modal */}
      {selectedTask && (
        <TaskCommentModal
          task={selectedTask}
          projectId={id}
          getToken={getToken}
          onClose={() => setSelectedTask(null)}
        />
      )}

      {/* Create Task Modal */}
      {showTaskModal && (
        <div style={s.overlay}>
          <div style={s.modal}>
            <h3 style={s.modalTitle}>Add New Task</h3>
            <form onSubmit={createTask}>
              <Field label="Title *" value={taskForm.title} onChange={v => setTaskForm({ ...taskForm, title: v })} placeholder="Task title" required />
              <Field label="Description" value={taskForm.description} onChange={v => setTaskForm({ ...taskForm, description: v })} placeholder="Details..." textarea />
              <div style={s.field}>
                <label style={s.label}>Column</label>
                <select style={s.input} value={taskForm.status} onChange={e => setTaskForm({ ...taskForm, status: e.target.value })}>
                  {COLUMNS.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
                </select>
              </div>
              <div style={s.field}>
                <label style={s.label}>Assign To</label>
                <select style={s.input} value={taskForm.assignedTo}
                  onChange={e => {
                    const uid = e.target.value;
                    const name = uid ? (project?.memberNames?.[uid] || uid) : 'Unassigned';
                    setTaskForm({ ...taskForm, assignedTo: uid, assignedName: name });
                  }}>
                  <option value="">Unassigned</option>
                  {project?.members?.map(uid => (
                    <option key={uid} value={uid}>{project?.memberNames?.[uid] || uid}</option>
                  ))}
                </select>
              </div>
              <Field label="Due Date" type="date" value={taskForm.dueDate} onChange={v => setTaskForm({ ...taskForm, dueDate: v })} />
              <div style={s.modalBtns}>
                <button type="button" style={s.cancelBtn} onClick={() => setShowTaskModal(false)}>Cancel</button>
                <button type="submit" style={s.addTaskBtn}>Create Task</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Member Modal */}
      {showMemberModal && (
        <div style={s.overlay}>
          <div style={s.modal}>
            <h3 style={s.modalTitle}>Add Member</h3>
            <input style={s.input} placeholder="Search by name or email..."
              value={memberSearch} onChange={e => searchMembers(e.target.value)} />
            <div style={{ marginTop: '12px' }}>
              {searchResults.map(u => (
                <div key={u.uid} style={s.memberResult}>
                  <div>
                    <p style={{ fontWeight: 500, fontSize: '0.88rem', color: '#172b4d' }}>{u.name}</p>
                    <p style={{ fontSize: '0.75rem', color: '#5e6c84' }}>{u.email}</p>
                  </div>
                  <button style={s.addMemberBtn} onClick={() => addMember(u)}>Add</button>
                </div>
              ))}
              {memberSearch && searchResults.length === 0 && (
                <p style={{ color: '#5e6c84', fontSize: '0.85rem', padding: '8px 0' }}>No users found</p>
              )}
            </div>
            <div style={{ marginTop: '16px' }}>
              <p style={{ fontSize: '0.82rem', fontWeight: 600, color: '#5e6c84', marginBottom: '8px' }}>Current Members</p>
              {project?.members?.map(uid => (
                <p key={uid} style={{ fontSize: '0.85rem', color: '#172b4d', padding: '4px 0' }}>
                  👤 {project?.memberNames?.[uid] || uid}
                </p>
              ))}
            </div>
            <div style={{ textAlign: 'right', marginTop: '16px' }}>
              <button style={s.cancelBtn} onClick={() => setShowMemberModal(false)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Simple field component
function Field({ label, value, onChange, placeholder, textarea, type = 'text', required }) {
  return (
    <div style={{ marginBottom: '14px' }}>
      <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 500, color: '#5e6c84', marginBottom: '5px' }}>{label}</label>
      {textarea ? (
        <textarea style={{ width: '100%', padding: '8px 10px', border: '1px solid #dfe1e6', borderRadius: '4px', fontSize: '0.88rem', outline: 'none', resize: 'vertical', height: '70px', fontFamily: 'Inter, sans-serif' }}
          placeholder={placeholder} value={value} onChange={e => onChange(e.target.value)} />
      ) : (
        <input style={{ width: '100%', padding: '8px 10px', border: '1px solid #dfe1e6', borderRadius: '4px', fontSize: '0.88rem', outline: 'none' }}
          type={type} placeholder={placeholder} value={value} onChange={e => onChange(e.target.value)} required={required} />
      )}
    </div>
  );
}

// Comments modal component
function TaskCommentModal({ task, projectId, getToken, onClose }) {
  const [comments, setComments] = useState([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        await getToken();
        const res = await axios.get(`/api/projects/${projectId}/tasks/${task.id}/comments`);
        setComments(res.data);
      } catch (e) {} finally { setLoading(false); }
    };
    load();
  }, [task.id]);

  const addComment = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    try {
      await getToken();
      const res = await axios.post(`/api/projects/${projectId}/tasks/${task.id}/comments`, { text });
      setComments(prev => [...prev, res.data]);
      setText('');
    } catch (e) { alert('Failed to add comment'); }
  };

  return (
    <div style={cs.overlay}>
      <div style={cs.modal}>
        <div style={cs.header}>
          <h3 style={cs.title}>{task.title}</h3>
          <button style={cs.close} onClick={onClose}>✕</button>
        </div>
        {task.description && <p style={cs.taskDesc}>{task.description}</p>}
        <div style={cs.meta}>
          <span>👤 {task.assignedName}</span>
          {task.dueDate && <span>📅 {task.dueDate}</span>}
        </div>
        <div style={cs.divider} />
        <p style={cs.sectionTitle}>Comments</p>
        <div style={cs.comments}>
          {loading ? <p style={{ color: '#5e6c84', fontSize: '0.85rem' }}>Loading...</p>
            : comments.length === 0 ? <p style={{ color: '#8993a4', fontSize: '0.85rem' }}>No comments yet. Be the first!</p>
            : comments.map(c => (
              <div key={c.id} style={cs.comment}>
                <div style={cs.avatar}>{c.authorName?.charAt(0).toUpperCase()}</div>
                <div>
                  <p style={cs.author}>{c.authorName} <span style={cs.time}>{new Date(c.createdAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span></p>
                  <p style={cs.commentText}>{c.text}</p>
                </div>
              </div>
            ))}
        </div>
        <form onSubmit={addComment} style={cs.form}>
          <input style={cs.input} placeholder="Write a comment..." value={text}
            onChange={e => setText(e.target.value)} />
          <button type="submit" style={cs.sendBtn}>Send</button>
        </form>
      </div>
    </div>
  );
}

const s = {
  page: { minHeight: '100vh', background: '#f4f5f7' },
  loading: { textAlign: 'center', padding: '80px', color: '#5e6c84' },
  header: { background: '#fff', borderBottom: '1px solid #dfe1e6', padding: '12px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' },
  headerLeft: { display: 'flex', alignItems: 'center', gap: '16px' },
  back: { color: '#0052cc', textDecoration: 'none', fontSize: '0.85rem', fontWeight: 500 },
  title: { fontSize: '1.1rem', fontWeight: 700, color: '#172b4d' },
  desc: { fontSize: '0.78rem', color: '#5e6c84', marginTop: '2px' },
  headerRight: { display: 'flex', alignItems: 'center', gap: '10px' },
  iconBtn: { background: 'none', border: '1px solid #dfe1e6', padding: '6px 10px', borderRadius: '4px', cursor: 'pointer', position: 'relative', fontSize: '0.88rem' },
  badge: { background: '#de350b', color: '#fff', borderRadius: '50%', width: '16px', height: '16px', fontSize: '0.65rem', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginLeft: '4px' },
  notifDropdown: { position: 'absolute', right: 0, top: '38px', background: '#fff', border: '1px solid #dfe1e6', borderRadius: '6px', width: '280px', boxShadow: '0 4px 12px rgba(0,0,0,0.1)', zIndex: 50 },
  notifTitle: { padding: '10px 14px', fontWeight: 600, fontSize: '0.85rem', color: '#172b4d', borderBottom: '1px solid #f4f5f7' },
  notifEmpty: { padding: '14px', color: '#5e6c84', fontSize: '0.82rem', textAlign: 'center' },
  notifItem: { padding: '10px 14px', borderBottom: '1px solid #f4f5f7', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
  notifMsg: { fontSize: '0.82rem', color: '#172b4d' },
  notifDismiss: { color: '#8993a4', fontSize: '0.75rem' },
  memberBtn: { background: 'none', border: '1px solid #dfe1e6', color: '#172b4d', padding: '6px 12px', borderRadius: '4px', cursor: 'pointer', fontSize: '0.85rem' },
  addTaskBtn: { background: '#0052cc', color: '#fff', border: 'none', padding: '7px 14px', borderRadius: '4px', cursor: 'pointer', fontWeight: 600, fontSize: '0.85rem' },
  board: { display: 'flex', gap: '16px', padding: '20px 24px', overflowX: 'auto', minHeight: 'calc(100vh - 90px)' },
  column: { background: '#ebecf0', borderRadius: '6px', width: '270px', minWidth: '270px', display: 'flex', flexDirection: 'column' },
  colHeader: (color) => ({ background: color, padding: '10px 12px', borderRadius: '6px 6px 0 0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }),
  colLabel: { fontWeight: 600, fontSize: '0.85rem', color: '#172b4d' },
  colCount: { background: 'rgba(0,0,0,0.1)', borderRadius: '10px', padding: '1px 7px', fontSize: '0.75rem', color: '#172b4d', fontWeight: 600 },
  colBody: { padding: '8px', flex: 1, display: 'flex', flexDirection: 'column', gap: '8px' },
  card: { background: '#fff', borderRadius: '4px', padding: '10px 12px', boxShadow: '0 1px 2px rgba(0,0,0,.08)', border: '1px solid #dfe1e6' },
  cardTop2: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '6px' },
  cardTitle: { fontWeight: 600, fontSize: '0.88rem', color: '#172b4d', lineHeight: 1.3, flex: 1 },
  delBtn: { background: 'none', border: 'none', color: '#8993a4', cursor: 'pointer', fontSize: '0.75rem', padding: '0 0 0 6px' },
  cardDesc: { color: '#5e6c84', fontSize: '0.78rem', marginBottom: '8px', lineHeight: 1.4 },
  cardMeta: { display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '8px' },
  assignee: { fontSize: '0.72rem', color: '#5e6c84', background: '#f4f5f7', padding: '2px 6px', borderRadius: '3px' },
  due: { fontSize: '0.72rem', color: '#5e6c84', background: '#f4f5f7', padding: '2px 6px', borderRadius: '3px' },
  cardActions: { display: 'flex', gap: '6px', alignItems: 'center' },
  commentBtn: { background: 'none', border: '1px solid #dfe1e6', color: '#5e6c84', padding: '3px 8px', borderRadius: '3px', cursor: 'pointer', fontSize: '0.72rem' },
  moveSelect: { flex: 1, border: '1px solid #dfe1e6', borderRadius: '3px', fontSize: '0.72rem', padding: '3px 4px', color: '#5e6c84', background: '#fff', cursor: 'pointer' },
  empty: { color: '#8993a4', fontSize: '0.78rem', textAlign: 'center', padding: '16px 0', fontStyle: 'italic' },
  overlay: { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 },
  modal: { background: '#fff', borderRadius: '8px', padding: '24px', width: '420px', maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 8px 32px rgba(0,0,0,0.2)' },
  modalTitle: { fontSize: '1.05rem', fontWeight: 700, color: '#172b4d', marginBottom: '18px' },
  field: { marginBottom: '14px' },
  label: { display: 'block', fontSize: '0.82rem', fontWeight: 500, color: '#5e6c84', marginBottom: '5px' },
  input: { width: '100%', padding: '8px 10px', border: '1px solid #dfe1e6', borderRadius: '4px', fontSize: '0.88rem', outline: 'none', color: '#172b4d' },
  modalBtns: { display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '20px' },
  cancelBtn: { background: 'none', border: '1px solid #dfe1e6', color: '#5e6c84', padding: '7px 14px', borderRadius: '4px', cursor: 'pointer', fontSize: '0.85rem' },
  memberResult: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderBottom: '1px solid #f4f5f7' },
  addMemberBtn: { background: '#0052cc', color: '#fff', border: 'none', padding: '4px 12px', borderRadius: '4px', cursor: 'pointer', fontSize: '0.8rem' },
};

const cs = {
  overlay: { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 },
  modal: { background: '#fff', borderRadius: '8px', width: '480px', maxHeight: '85vh', display: 'flex', flexDirection: 'column', boxShadow: '0 8px 32px rgba(0,0,0,0.2)' },
  header: { padding: '16px 20px', borderBottom: '1px solid #dfe1e6', display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontWeight: 700, color: '#172b4d', fontSize: '1rem' },
  close: { background: 'none', border: 'none', color: '#5e6c84', cursor: 'pointer', fontSize: '1rem' },
  taskDesc: { padding: '12px 20px 0', color: '#5e6c84', fontSize: '0.85rem', lineHeight: 1.5 },
  meta: { padding: '8px 20px', display: 'flex', gap: '12px', fontSize: '0.78rem', color: '#5e6c84' },
  divider: { border: 'none', borderTop: '1px solid #f4f5f7', margin: '0 20px' },
  sectionTitle: { padding: '12px 20px 8px', fontWeight: 600, fontSize: '0.85rem', color: '#172b4d' },
  comments: { flex: 1, overflowY: 'auto', padding: '0 20px', display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '300px' },
  comment: { display: 'flex', gap: '10px', alignItems: 'flex-start' },
  avatar: { width: '28px', height: '28px', borderRadius: '50%', background: '#0052cc', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem', fontWeight: 700, flexShrink: 0 },
  author: { fontSize: '0.78rem', fontWeight: 600, color: '#172b4d', marginBottom: '3px' },
  time: { fontWeight: 400, color: '#8993a4', marginLeft: '6px' },
  commentText: { fontSize: '0.85rem', color: '#172b4d', lineHeight: 1.4 },
  form: { padding: '12px 20px 16px', borderTop: '1px solid #f4f5f7', display: 'flex', gap: '8px' },
  input: { flex: 1, padding: '8px 10px', border: '1px solid #dfe1e6', borderRadius: '4px', fontSize: '0.85rem', outline: 'none' },
  sendBtn: { background: '#0052cc', color: '#fff', border: 'none', padding: '8px 16px', borderRadius: '4px', cursor: 'pointer', fontWeight: 600, fontSize: '0.85rem' },
};
