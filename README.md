# TaskFlow — Project Management Tool
### CodeAlpha Internship — Task 3

A collaborative project management tool like Trello, built with React, Node.js, Firebase, and Socket.io.

---

## Features

- **Project Boards** — Create group projects with Kanban board
- **Task Cards** — Create, assign, move tasks across columns (To Do → In Progress → Review → Done)
- **Comments** — Comment and communicate within tasks
- **Team Members** — Add members to projects, assign tasks
- **Real-time Updates** — Live task updates using Socket.io WebSockets
- **Notifications** — Get notified when assigned a task
- **Firebase Auth** — Secure login and registration

## Tech Stack

- Frontend: React 18, React Router v6
- Backend: Node.js, Express.js, Socket.io
- Database: Firebase Firestore
- Auth: Firebase Authentication

## Setup

### 1. Firebase Setup
1. Create project at https://console.firebase.google.com
2. Enable Email/Password Authentication
3. Create Firestore database in test mode
4. Get service account key → fill in `backend/firebase.config.js`
5. Get web app config → fill in `frontend/src/firebase.js`

### 2. Run
```bash
npm run install-all
npm start
```

Frontend: http://localhost:3000  
Backend: http://localhost:5002
