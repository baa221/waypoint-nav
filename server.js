const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();
const pool = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// 1. Get all saved locations (GET)
app.get('/api/locations', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM locations ORDER BY created_at DESC');
    res.json(result.rows);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Server error while fetching locations' });
  }
});

// 2. Save a new location (POST)
app.post('/api/locations', async (req, res) => {
  try {
    const { name, notes, latitude, longitude, accuracy } = req.body;
    if (!name || latitude === undefined || longitude === undefined) {
      return res.status(400).json({ error: 'Name, latitude, and longitude are required' });
    }
    const result = await pool.query(
      'INSERT INTO locations (name, notes, latitude, longitude, accuracy) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [name, notes || '', latitude, longitude, accuracy || null]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Server error while saving location' });
  }
});

// 3. Delete a saved location (DELETE)
app.delete('/api/locations/:id', async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query('DELETE FROM locations WHERE id = $1', [id]);
    res.json({ message: 'Location deleted' });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Server error while deleting location' });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
