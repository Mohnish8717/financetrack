# Personal Finance Tracking System

A full-stack application for family and personal finance management.

## 📁 Repository Structure

- `frontend/`: React + Vite application (Vibrant Terminal Aesthetic)
- `backend/`: Node.js + Express API with SQLite (Better-SQLite3)

## 🚀 Getting Started

1. **Install Dependencies**
   ```bash
   npm run install:all
   ```

2. **Configure Environment**
   - Copy `backend/.env.example` to `backend/.env`
   - Copy `frontend/.env.example` to `frontend/.env`

3. **Seed Database**
   ```bash
   npm run seed
   ```

4. **Launch Application**
   ```bash
   npm run dev
   ```
   This will start both the frontend (port 5173/5174) and backend (port 3000) using `concurrently`.

## 🌐 Deployment (Render.com)

This repository includes a `render.yaml` file for easy deployment using Render Blueprints.

### ⚠️ Important Note on SQLite Persistence
By default, Render's free tier has an ephemeral disk. This means your SQLite database (`finance.db`) will be **reset** every time the service restarts or redeploys.

To keep your data persistent:
- **Option A (Paid)**: Use Render's [Persistent Disk](https://render.com/docs/disks) (requires $5/month) and mount it to `/data`.
- **Option B (Free)**: Switch the backend to use a hosted PostgreSQL database (e.g., [Supabase](https://supabase.com) or [Neon](https://neon.tech)).

### Deployment Steps
1. Push this code to GitHub.
2. Go to [Render Dashboard](https://dashboard.render.com).
3. Click **New** -> **Blueprint**.
4. Select your `financetrack` repository.
5. Render will automatically detect `render.yaml` and set up the API and Web services.

## 🛠️ Tech Stack

- **Frontend**: React, Tailwind CSS, Lucide-React, Recharts
- **Backend**: Node.js, Express, Better-SQLite3, Joi, Socket.io
