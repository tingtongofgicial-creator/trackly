/**
 * TrackLy - Link Tracking Server
 * Run: node server.js
 * Deploy: any Node.js host (Railway, Render, VPS, etc.)
 */

const express = require('express');
const cors = require('cors');
const path = require('path');
const Datastore = require('@seald-io/nedb');

const app = express();
const PORT = process.env.PORT || 3000;
const BASE_URL = process.env.BASE_URL || `http://localhost:${PORT}`;

// ── Database Setup ────────────────────────────────────────────────────────────
const db = {
  links: new Datastore({ filename: path.join(__dirname, 'db/links.db'), autoload: true }),
  clicks: new Datastore({ filename: path.join(__dirname, 'db/clicks.db'), autoload: true }),
};

// Index for fast lookups
db.links.ensureIndex({ fieldName: 'shortId', unique: true });
db.clicks.ensureIndex({ fieldName: 'shortId' });

// ── Middleware ────────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ── Helpers ───────────────────────────────────────────────────────────────────
function generateId(len = 7) {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let id = '';
  for (let i = 0; i < len; i++) id += chars[Math.floor(Math.random() * chars.length)];
  return id;
}

function getClientInfo(req) {
  return {
    ip: req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.socket.remoteAddress,
    userAgent: req.headers['user-agent'] || 'Unknown',
    referer: req.headers['referer'] || null,
    timestamp: new Date().toISOString(),
  };
}

// ── REDIRECT ROUTE (must be before static files) ─────────────────────────────
// When someone visits /r/abc1234, log the click and redirect
app.get('/r/:shortId', (req, res) => {
  const { shortId } = req.params;

  db.links.findOne({ shortId }, (err, link) => {
    if (err || !link) {
      return res.status(404).send(`
        <html><body style="font-family:monospace;background:#0a0a0f;color:#e2e8f0;display:flex;align-items:center;justify-content:center;height:100vh;margin:0">
          <div style="text-align:center">
            <h2 style="color:#f87171">404 — Link not found</h2>
            <p style="color:#64748b;margin-top:8px">This tracking link does not exist or was deleted.</p>
            <a href="/" style="color:#00f5a0;text-decoration:none;margin-top:16px;display:inline-block">← Go to TrackLy</a>
          </div>
        </body></html>
      `);
    }

    // Log the click
    const clickData = {
      shortId,
      linkId: link._id,
      ...getClientInfo(req),
    };

    db.clicks.insert(clickData, () => {
      // Update click count on the link document
      db.links.update({ shortId }, { $inc: { clicks: 1 } }, {}, () => {
        res.redirect(302, link.originalUrl);
      });
    });
  });
});

// ── API: Create a tracked link ────────────────────────────────────────────────
app.post('/api/links', (req, res) => {
  let { url } = req.body;

  if (!url || typeof url !== 'string') {
    return res.status(400).json({ error: 'URL is required' });
  }

  url = url.trim();
  if (!/^https?:\/\//i.test(url)) {
    if (url.includes('.')) url = 'https://' + url;
    else return res.status(400).json({ error: 'Invalid URL. Must start with http:// or https://' });
  }

  const shortId = generateId();
  const doc = {
    shortId,
    originalUrl: url,
    trackingUrl: `${BASE_URL}/r/${shortId}`,
    clicks: 0,
    createdAt: new Date().toISOString(),
  };

  db.links.insert(doc, (err, newDoc) => {
    if (err) return res.status(500).json({ error: 'Failed to create link' });
    res.status(201).json(newDoc);
  });
});

// ── API: Get all links ────────────────────────────────────────────────────────
app.get('/api/links', (req, res) => {
  db.links.find({}).sort({ createdAt: -1 }).exec((err, docs) => {
    if (err) return res.status(500).json({ error: 'Failed to fetch links' });
    res.json(docs);
  });
});

// ── API: Get a single link with click history ─────────────────────────────────
app.get('/api/links/:shortId', (req, res) => {
  const { shortId } = req.params;

  db.links.findOne({ shortId }, (err, link) => {
    if (err || !link) return res.status(404).json({ error: 'Link not found' });

    // Get last 14 clicks for the mini chart
    db.clicks
      .find({ shortId })
      .sort({ timestamp: -1 })
      .limit(14)
      .exec((err2, clicks) => {
        res.json({ ...link, recentClicks: clicks.reverse() });
      });
  });
});

// ── API: Get click details for a link ─────────────────────────────────────────
app.get('/api/links/:shortId/clicks', (req, res) => {
  const { shortId } = req.params;
  const limit = parseInt(req.query.limit) || 100;

  db.clicks
    .find({ shortId })
    .sort({ timestamp: -1 })
    .limit(limit)
    .exec((err, clicks) => {
      if (err) return res.status(500).json({ error: 'Failed to fetch clicks' });
      res.json(clicks);
    });
});

// ── API: Delete a link ────────────────────────────────────────────────────────
app.delete('/api/links/:shortId', (req, res) => {
  const { shortId } = req.params;

  db.links.remove({ shortId }, {}, (err, numRemoved) => {
    if (err) return res.status(500).json({ error: 'Failed to delete' });
    if (numRemoved === 0) return res.status(404).json({ error: 'Link not found' });

    // Also remove all click records
    db.clicks.remove({ shortId }, { multi: true }, () => {
      res.json({ success: true });
    });
  });
});

// ── API: Stats overview ───────────────────────────────────────────────────────
app.get('/api/stats', (req, res) => {
  db.links.count({}, (err, totalLinks) => {
    db.clicks.count({}, (err2, totalClicks) => {
      res.json({ totalLinks, totalClicks });
    });
  });
});

// ── Catch-all: serve frontend ─────────────────────────────────────────────────
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ── Start ─────────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n🔗 TrackLy is running!`);
  console.log(`   Local:  http://localhost:${PORT}`);
  console.log(`   Set BASE_URL env var when deploying to production\n`);
});
