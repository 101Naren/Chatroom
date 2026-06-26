# ChatApp — Task 04 (Real-Time Chat Application)

Full-stack real-time chat app built with:
- **Frontend**: React 18 + TypeScript + Vite
- **Backend**: Node.js + Express + Socket.io
- **Database**: MySQL
- **Auth**: JWT + bcryptjs

## Features
- ✅ Register / Login with JWT auth
- ✅ Public chat rooms (create, join, leave)
- ✅ Private DMs between users
- ✅ Real-time messaging via WebSocket (Socket.io)
- ✅ Typing indicators
- ✅ Online/offline presence indicators
- ✅ Chat history (persisted in MySQL)
- ✅ File & image sharing (multer upload)
- ✅ In-app notifications + browser push notifications
- ✅ Member list per room

---

## Setup

### 1. Create MySQL database
```sql
CREATE DATABASE chatapp;
```

### 2. Backend
```
cd backend
copy .env.example .env
```
Edit `.env` with your DB credentials and a JWT secret.

```
npm install
npm run dev
```
Server runs on `http://localhost:5000`

### 3. Frontend
```
cd frontend
npm install
npm run dev
```
App runs on `http://localhost:5173`

---

## Project Structure
```
chatapp/
├── backend/
│   └── src/
│       ├── index.ts          # Entry point
│       ├── db.ts             # MySQL pool + schema init
│       ├── socket.ts         # Socket.io handler
│       ├── middleware/
│       │   └── auth.ts       # JWT middleware
│       └── routes/
│           ├── auth.ts       # Register, login, profile
│           ├── rooms.ts      # CRUD rooms, join/leave
│           ├── messages.ts   # Room & DM history
│           └── upload.ts     # File upload
└── frontend/
    └── src/
        ├── App.tsx
        ├── main.tsx
        ├── index.css
        ├── api.ts            # Axios instance
        ├── types.ts          # Shared TypeScript types
        ├── context/
        │   ├── AuthContext.tsx
        │   └── SocketContext.tsx
        ├── pages/
        │   ├── Login.tsx
        │   ├── Register.tsx
        │   └── Home.tsx      # Main chat layout
        └── components/
            ├── RoomChat.tsx
            ├── DMChat.tsx
            ├── MessageBubble.tsx
            ├── ChatInput.tsx
            ├── RoomsBrowser.tsx
            └── NewDMModal.tsx
```
