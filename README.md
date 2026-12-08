# Connect Chat — Frontend

## Requirements
- Node.js 20+
- Backend running at `http://localhost:5000`

## Setup
```bash
npm install
cp .env.example .env
npm run dev
```
Open `http://localhost:5173`.

The starter includes registration/login, a chat list, user search, conversation history, message sending, and Socket.IO client wiring. Configure the backend first. For production, replace localStorage access-token storage with a secure cookie-based session strategy and add refresh-token handling.
