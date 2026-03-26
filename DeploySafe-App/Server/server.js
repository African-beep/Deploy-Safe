require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const { createClient } = require('@supabase/supabase-js');
const { runAudit } = require('./services/auditService');

// Initialize Express
const app = express();
const PORT = process.env.PORT || 5000;

// Initialize Supabase Admin
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

// --- MIDDLEWARE ---
app.use(helmet()); 
app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:5173', 
  methods: ['GET', 'POST'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json());

// --- ROUTES ---

// 1. Health Check
app.get('/', (req, res) => {
  res.status(200).json({ status: 'DeploySafe API Online', version: '1.0.0' });
});

/**
 * 2. POST /api/scan
 * Initiates a new Audit
 */
app.post('/api/scan', async (req, res) => {
  const { url, userId } = req.body;

  if (!url || !userId) {
    return res.status(400).json({ error: 'Missing URL or User ID' });
  }

  try {
    try {
      new URL(url);
    } catch (_) {
      return res.status(400).json({ error: 'Invalid URL format' });
    }

    const { data, error } = await supabase
      .from('scans')
      .insert([
        { user_id: userId, target_url: url, status: 'pending' }
      ])
      .select()
      .single();

    if (error) throw error;

    const scanId = data.id;

    runAudit(scanId, url, supabase); 

    return res.status(202).json({ 
      message: 'Scan initiated successfully', 
      scanId: scanId 
    });

  } catch (err) {
    console.error('[Scan Error]', err.message);
    return res.status(500).json({ error: 'Failed to initiate scan.' });
  }
});

// --- START SERVER ---
app.listen(PORT, () => {
  console.log(`\n🛡️  DeploySafe Backend running on port ${PORT}`);
});