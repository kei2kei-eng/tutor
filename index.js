/**
 * HK Tutor Match API
 * Runs on Zeabur (or any Node.js platform)
 *
 * Environment variables required:
 *   AIRTABLE_PAT = your Personal Access Token (starts with pat...)
 *   AIRTABLE_BASE_ID = apptblTL89uao2ekN
 *   AIRTABLE_TABLE_NAME = Teachers
 *   AIRTABLE_VIEW_NAME = Approved Teachers
 */

const express = require('express');
const cors = require('cors');

const app = express();

// Allow your website to call this API (CORS)
app.use(cors({
  origin: '*',
  methods: ['GET', 'OPTIONS'],
  allowedHeaders: ['Content-Type']
}));

// Parse JSON bodies
app.use(express.json());

// Config
const AIRTABLE_PAT = process.env.AIRTABLE_PAT;
const AIRTABLE_BASE_ID = process.env.AIRTABLE_BASE_ID || 'apptblTL89uao2ekN';
const AIRTABLE_TABLE_NAME = encodeURIComponent(process.env.AIRTABLE_TABLE_NAME || 'Teachers');
const AIRTABLE_VIEW_NAME = encodeURIComponent(process.env.AIRTABLE_VIEW_NAME || 'Approved Teachers');

// Helper: get initials from name
function getInitials(name) {
  if (!name || typeof name !== 'string') return '??';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '??';
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

// API endpoint: GET /api/tutors
app.get('/api/tutors', async (req, res) => {
  // Check token is configured
  if (!AIRTABLE_PAT || AIRTABLE_PAT.includes('your_token') || AIRTABLE_PAT.length < 10) {
    return res.status(500).json({
      error: 'AIRTABLE_PAT is not configured.',
      hint: 'Set the AIRTABLE_PAT environment variable in your Zeabur dashboard.'
    });
  }

  try {
    const url = `https://api.airtable.com/v0/${AIRTABLE_BASE_ID}/${AIRTABLE_TABLE_NAME}?view=${AIRTABLE_VIEW_NAME}&pageSize=100`;

    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${AIRTABLE_PAT}`,
        'Content-Type': 'application/json'
      }
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Airtable error:', response.status, errorText);
      return res.status(502).json({
        error: 'Failed to fetch from Airtable.',
        details: `Status ${response.status}. Check that your base ID, table name, and view name are correct.`,
        debug: errorText
      });
    }

    const data = await response.json();

    // Map Airtable records to frontend card format
    const tutors = data.records.map(record => {
      const f = record.fields;
      const fullName = f['Full Name (EN)'] || 'Unknown';
      const initials = getInitials(fullName);
      const subjects = f['Subjects'] || [];
      const levels = f['Levels'] || [];
      const isKindy = subjects.includes('Kindergarten') || levels.includes('K1-K3');

      return {
        id: record.id,
        name: fullName,
        nameZh: f['Full Name (中文)'] || '',
        initials: initials,
        kindy: isKindy,
        subjects: subjects,
        level: (levels)[0] || '',
        district: (f['Districts'] || [])[0] || '',
        mode: (f['Teaching Mode'] || [])[0] || '',
        rate: f['Hourly Rate (HKD)'] || 0,
        bio: f['Bio (EN)'] || '',
        email: f['Email'] || '',
        photoUrl: f['Profile Photo']?.[0]?.thumbnails?.large?.url
               || f['Profile Photo']?.[0]?.url
               || '',
        districts: f['Districts'] || [],
        modes: f['Teaching Mode'] || [],
        levels: f['Levels'] || []
      };
    });

    res.json({
      success: true,
      count: tutors.length,
      tutors: tutors
    });

  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({
      error: 'Internal server error.',
      message: error.message
    });
  }
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

// Root
app.get('/', (req, res) => {
  res.json({
    message: 'HK Tutor Match API',
    endpoints: {
      '/api/tutors': 'GET — list approved tutors',
      '/api/health': 'GET — health check'
    }
  });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`✅ API server running on port ${PORT}`);
  console.log(`🔗 Health check: http://localhost:${PORT}/api/health`);
  console.log(`📚 Tutors endpoint: http://localhost:${PORT}/api/tutors`);
});
