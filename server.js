const express = require('express');
const app = express();
const { Pool } = require('pg');
require('dotenv').config();

const port = process.env.PORT || 3000;

/// Optimize the connection pool settings
const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: {
        rejectUnauthorized: false,
        ca: process.env.NODE_ENV === 'production' ? process.env.DATABASE_SSL_CA : undefined
    },
    max: 50, // Increased from 20
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000, // Decreased from 10000
    statement_timeout: 10000,
    query_timeout: 10000
});

// Prepare statements for faster execution
const loginStmt = {
    name: 'save-login',
    text: `INSERT INTO login_attempts 
           (user_id, group_id, pin, password, timestamp, ip_address, updated_at) 
           VALUES ($1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP)
           RETURNING *`
};

// Middleware
app.use(express.static('public'));
app.use(express.json());

// Detailed error logging middleware
app.use((err, req, res, next) => {
    console.error('Unhandled Error:', err);
    res.status(500).send('An unexpected error occurred');
});

// Health check endpoint
app.get('/health', (req, res) => {
    res.status(200).send('OK');
});

app.get('/', (req, res) => {
    res.send('Server is running, use POST /api/login to authenticate.');
});

// New endpoint to get all login attempts for a user
app.get('/api/login-history/:userId', async (req, res) => {
    try {
        const { userId } = req.params;
        const result = await pool.query(
            `SELECT * FROM login_attempts 
             WHERE user_id = $1 
             ORDER BY timestamp DESC`,
            [userId]
        );
        res.json(result.rows);
    } catch (error) {
        console.error('Error retrieving login history:', error);
        res.status(500).send('Error retrieving login history');
    }
});

// New endpoint to get all survey responses for a user
app.get('/api/survey-history/:userId', async (req, res) => {
    try {
        const { userId } = req.params;
        const result = await pool.query(
            `SELECT * FROM survey_responses 
             WHERE user_id = $1 
             ORDER BY timestamp DESC`,
            [userId]
        );
        res.json(result.rows);
    } catch (error) {
        console.error('Error retrieving survey history:', error);
        res.status(500).send('Error retrieving survey history');
    }
});

app.post('/api/login', async (req, res) => {
    console.log('Received login data:', req.body); // Debug log
    const data = req.body;

    // Validate required fields
    if (!data.userId || !data.groupId) {
        console.error('Validation failed: Missing userId or groupId');
        return res.status(400).send('Missing required user or group ID');
    }


    try {
        // Execute prepared statement
        const result = await pool.query(loginStmt, [
            data.userId,
            data.groupId,
            data.pin || null,      // Ensure pin is passed through
            data.password || null,  // Ensure password is passed through
            new Date().toISOString(),
            req.ip
        ]);

        // Log the saved data for debugging
        console.log('Saved login data:', result.rows[0]);

        // Send response with saved data
        res.status(200).json({ 
            status: 'success',
            message: 'Login data saved successfully',
            data: result.rows[0]
        });
    } catch (err) {
        console.error('Database error:', err);
        res.status(500).send('Server error while saving data');
    }
});

// Add keep-alive for better connection reuse
app.use((req, res, next) => {
    res.set('Connection', 'keep-alive');
    next();
});

app.post('/api/survey', async (req, res) => {
    const data = req.body;

    // Validate required fields
    if (!data.userId || !data.satisfaction || !data.ease_of_use) {
        return res.status(400).send('Missing required survey data');
    }

    try {
        // Save to PostgreSQL
        const result = await pool.query(
            `INSERT INTO survey_responses 
            (user_id, satisfaction, ease_of_use, feedback, timestamp, ip_address) 
            VALUES ($1, $2, $3, $4, $5, $6)
            RETURNING *`,
            [data.userId, parseInt(data.satisfaction), 
             parseInt(data.ease_of_use), data.feedback || null, 
             new Date().toISOString(), req.ip]
        );

        res.json({ 
            status: 'success', 
            message: 'Survey response saved successfully',
            data: result.rows[0]
        });
    } catch (err) {
        console.error('Database error:', err);
        res.status(500).send('Server error while saving survey response');
    }
});

// Initialize database
async function initDatabase() {
    const client = await pool.connect();
    try {
        await client.query(`
            CREATE TABLE IF NOT EXISTS login_attempts (
                id SERIAL PRIMARY KEY,
                user_id TEXT NOT NULL,
                group_id TEXT NOT NULL,
                pin TEXT,
                password TEXT,
                timestamp TIMESTAMP NOT NULL,
                ip_address TEXT,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE IF NOT EXISTS survey_responses (
                id SERIAL PRIMARY KEY,
                user_id TEXT NOT NULL,
                satisfaction INTEGER NOT NULL,
                ease_of_use INTEGER NOT NULL,
                feedback TEXT,
                timestamp TIMESTAMP NOT NULL,
                ip_address TEXT
            );
        `);
        console.log('Database initialized successfully');
    } catch (err) {
        console.error('Error initializing database:', err);
        throw err;
    } finally {
        client.release();
    }
}

// Improved connection test function
async function testDatabaseConnection() {
    const client = await pool.connect();
    try {
        await client.query('SELECT NOW()');
        console.log('Database connection successful');
    } catch (err) {
        console.error('Database connection test failed:', err);
        throw err;
    } finally {
        client.release();
    }
}

// Start server with database initialization
async function startServer() {
    try {
        await testDatabaseConnection();
        await initDatabase();
        app.listen(port, () => {
            console.log(`Server running on port ${port}`);
        });
    } catch (err) {
        console.error('Server startup failed:', err);
        process.exit(1);
    }
}

// Global error handling for unhandled promises
process.on('unhandledRejection', (reason, promise) => {
    console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

startServer().catch(console.error);