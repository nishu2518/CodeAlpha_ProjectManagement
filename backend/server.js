const express = require('express');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');
const admin = require('firebase-admin');
const { FIREBASE_SERVICE_ACCOUNT } = require('./firebase.config');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

const PORT = process.env.PORT || 5002;

admin.initializeApp({ credential: admin.credential.cert(FIREBASE_SERVICE_ACCOUNT) });
const db = admin.firestore();
const auth = admin.auth();

app.use(cors());
app.use(express.json());

// ─── AUTH MIDDLEWARE ──────────────────────────────────────────────────────────
const verifyToken = async (req, res, next) => {
  const token = req.headers.authorization?.split('Bearer ')[1];
  if (!token) return res.status(401).json({ error: 'No token' });
  try {
    req.user = await auth.verifyIdToken(token);
    next();
  } catch {
    res.status(401).json({ error: 'Invalid token' });
  }
};

// ─── USER ROUTES ──────────────────────────────────────────────────────────────
// Save user profile after registration
app.post('/api/users', verifyToken, async (req, res) => {
  try {
    const { name } = req.body;
    await db.collection('users').doc(req.user.uid).set({
      name,
      email: req.user.email,
      uid: req.user.uid,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    }, { merge: true });
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Search users (for adding members)
app.get('/api/users/search', verifyToken, async (req, res) => {
  try {
    const { q } = req.query;
    if (!q) return res.json([]);
    const snap = await db.collection('users').get();
    const users = snap.docs
      .map(d => d.data())
      .filter(u =>
        u.uid !== req.user.uid &&
        (u.name?.toLowerCase().includes(q.toLowerCase()) ||
         u.email?.toLowerCase().includes(q.toLowerCase()))
      )
      .slice(0, 5);
    res.json(users);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ─── PROJECT ROUTES ───────────────────────────────────────────────────────────
// Get all projects for current user
app.get('/api/projects', verifyToken, async (req, res) => {
  try {
    const snap = await db.collection('projects')
      .where('members', 'array-contains', req.user.uid)
      .get();
    const projects = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    res.json(projects);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Create project
app.post('/api/projects', verifyToken, async (req, res) => {
  try {
    const { name, description } = req.body;
    if (!name) return res.status(400).json({ error: 'Project name required' });
    const ref = await db.collection('projects').add({
      name,
      description: description || '',
      owner: req.user.uid,
      ownerName: req.user.name || req.user.email,
      members: [req.user.uid],
      memberNames: { [req.user.uid]: req.user.name || req.user.email },
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    res.json({ id: ref.id, name, description });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Get single project
app.get('/api/projects/:id', verifyToken, async (req, res) => {
  try {
    const doc = await db.collection('projects').doc(req.params.id).get();
    if (!doc.exists) return res.status(404).json({ error: 'Project not found' });
    const project = { id: doc.id, ...doc.data() };
    if (!project.members.includes(req.user.uid))
      return res.status(403).json({ error: 'Access denied' });
    res.json(project);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Add member to project
app.post('/api/projects/:id/members', verifyToken, async (req, res) => {
  try {
    const { uid, name } = req.body;
    const ref = db.collection('projects').doc(req.params.id);
    await ref.update({
      members: admin.firestore.FieldValue.arrayUnion(uid),
      [`memberNames.${uid}`]: name,
    });
    io.to(req.params.id).emit('project_updated', { type: 'member_added', name });
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ─── TASK ROUTES ──────────────────────────────────────────────────────────────
// Get tasks for a project
app.get('/api/projects/:id/tasks', verifyToken, async (req, res) => {
  try {
    const snap = await db.collection('projects').doc(req.params.id)
      .collection('tasks').get();
    const tasks = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    res.json(tasks);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Create task
app.post('/api/projects/:id/tasks', verifyToken, async (req, res) => {
  try {
    const { title, description, status, assignedTo, assignedName, dueDate } = req.body;
    if (!title) return res.status(400).json({ error: 'Task title required' });
    const ref = await db.collection('projects').doc(req.params.id)
      .collection('tasks').add({
        title,
        description: description || '',
        status: status || 'todo',
        assignedTo: assignedTo || null,
        assignedName: assignedName || 'Unassigned',
        dueDate: dueDate || null,
        createdBy: req.user.uid,
        createdByName: req.user.name || req.user.email,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      });

    const task = { id: ref.id, title, status: status || 'todo', assignedName: assignedName || 'Unassigned' };
    io.to(req.params.id).emit('task_created', task);

    // Notify assigned user
    if (assignedTo && assignedTo !== req.user.uid) {
      await db.collection('notifications').add({
        to: assignedTo,
        message: `You were assigned "${title}" in a project`,
        projectId: req.params.id,
        taskId: ref.id,
        read: false,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      });
      io.to(assignedTo).emit('notification', { message: `You were assigned "${title}"` });
    }

    res.json(task);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Update task (move between columns / edit)
app.put('/api/projects/:projectId/tasks/:taskId', verifyToken, async (req, res) => {
  try {
    const { title, description, status, assignedTo, assignedName, dueDate } = req.body;
    const updates = {};
    if (title !== undefined) updates.title = title;
    if (description !== undefined) updates.description = description;
    if (status !== undefined) updates.status = status;
    if (assignedTo !== undefined) updates.assignedTo = assignedTo;
    if (assignedName !== undefined) updates.assignedName = assignedName;
    if (dueDate !== undefined) updates.dueDate = dueDate;

    await db.collection('projects').doc(req.params.projectId)
      .collection('tasks').doc(req.params.taskId).update(updates);

    io.to(req.params.projectId).emit('task_updated', { id: req.params.taskId, ...updates });
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Delete task
app.delete('/api/projects/:projectId/tasks/:taskId', verifyToken, async (req, res) => {
  try {
    await db.collection('projects').doc(req.params.projectId)
      .collection('tasks').doc(req.params.taskId).delete();
    io.to(req.params.projectId).emit('task_deleted', { id: req.params.taskId });
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ─── COMMENT ROUTES ───────────────────────────────────────────────────────────
app.get('/api/projects/:projectId/tasks/:taskId/comments', verifyToken, async (req, res) => {
  try {
    const snap = await db.collection('projects').doc(req.params.projectId)
      .collection('tasks').doc(req.params.taskId)
      .collection('comments').orderBy('createdAt', 'asc').get();
    const comments = snap.docs.map(d => ({
      id: d.id, ...d.data(),
      createdAt: d.data().createdAt?.toDate?.().toISOString() || new Date().toISOString(),
    }));
    res.json(comments);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/projects/:projectId/tasks/:taskId/comments', verifyToken, async (req, res) => {
  try {
    const { text } = req.body;
    if (!text) return res.status(400).json({ error: 'Comment text required' });

    const userDoc = await db.collection('users').doc(req.user.uid).get();
    const userName = userDoc.exists ? userDoc.data().name : req.user.email;

    const ref = await db.collection('projects').doc(req.params.projectId)
      .collection('tasks').doc(req.params.taskId)
      .collection('comments').add({
        text,
        authorId: req.user.uid,
        authorName: userName,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      });

    const comment = { id: ref.id, text, authorName: userName, createdAt: new Date().toISOString() };
    io.to(req.params.projectId).emit('comment_added', { taskId: req.params.taskId, comment });
    res.json(comment);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ─── NOTIFICATIONS ────────────────────────────────────────────────────────────
app.get('/api/notifications', verifyToken, async (req, res) => {
  try {
    const snap = await db.collection('notifications')
      .where('to', '==', req.user.uid)
      .where('read', '==', false)
      .get();
    const notifs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    res.json(notifs);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.put('/api/notifications/:id/read', verifyToken, async (req, res) => {
  try {
    await db.collection('notifications').doc(req.params.id).update({ read: true });
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ─── SOCKET.IO ────────────────────────────────────────────────────────────────
io.on('connection', (socket) => {
  socket.on('join_project', (projectId) => socket.join(projectId));
  socket.on('join_user', (uid) => socket.join(uid));
  socket.on('disconnect', () => {});
});

server.listen(PORT, () => console.log(`🚀 Server on http://localhost:${PORT}`));
