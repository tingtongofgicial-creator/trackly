# 🔗 TrackLy — Link Tracking App

A fully working link tracker. Create tracking URLs, share them, and count every real click.

---

## 📁 Project Structure

```
trackly/
├── server.js          ← Express backend + API + redirect handler
├── package.json
├── db/                ← Auto-created, stores your data (NeDB files)
│   ├── links.db
│   └── clicks.db
└── public/
    └── index.html     ← Frontend (served by Express)
```

---

## 🚀 Quick Start (Local)

```bash
# 1. Install dependencies
npm install

# 2. Run the server
node server.js

# 3. Open in browser
# http://localhost:3000
```

---

## 🌐 Deploy to a Server (VPS / Ubuntu)

### Step 1 — Upload your files
```bash
scp -r ./trackly user@your-server-ip:/home/user/trackly
```

### Step 2 — Install Node.js on server (if needed)
```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
```

### Step 3 — Install dependencies & run
```bash
cd /home/user/trackly
npm install
BASE_URL=https://yourdomain.com node server.js
```

### Step 4 — Keep it running with PM2
```bash
npm install -g pm2
BASE_URL=https://yourdomain.com pm2 start server.js --name trackly
pm2 save
pm2 startup
```

### Step 5 — Nginx reverse proxy (optional but recommended)
```nginx
server {
    listen 80;
    server_name yourdomain.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_cache_bypass $http_upgrade;
    }
}
```

---

## ☁️ Deploy to Railway (Free tier)

1. Push this folder to a GitHub repo
2. Go to [railway.app](https://railway.app) → New Project → Deploy from GitHub
3. Add environment variable: `BASE_URL=https://your-app.railway.app`
4. Done! Railway auto-runs `npm start`

---

## ☁️ Deploy to Render (Free tier)

1. Push to GitHub
2. Go to [render.com](https://render.com) → New Web Service
3. Set **Start Command**: `node server.js`
4. Add env var: `BASE_URL=https://your-app.onrender.com`

---

## 🔑 Environment Variables

| Variable   | Default                  | Description                          |
|------------|--------------------------|--------------------------------------|
| `PORT`     | `3000`                   | Port the server listens on           |
| `BASE_URL` | `http://localhost:3000`  | Your public domain (for tracking URLs) |

---

## 📡 API Reference

| Method | Endpoint                        | Description                  |
|--------|---------------------------------|------------------------------|
| POST   | `/api/links`                    | Create tracking link         |
| GET    | `/api/links`                    | List all links               |
| GET    | `/api/links/:shortId`           | Get link + recent clicks     |
| GET    | `/api/links/:shortId/clicks`    | Get click details            |
| DELETE | `/api/links/:shortId`           | Delete a link                |
| GET    | `/api/stats`                    | Total links + clicks count   |
| GET    | `/r/:shortId`                   | Redirect + record click      |

---

## 🗄️ Database

Uses **NeDB** — a lightweight, file-based database (like SQLite but pure JS).  
No setup required. Data is saved automatically in the `db/` folder.

To back up your data: just copy the `db/` folder.
