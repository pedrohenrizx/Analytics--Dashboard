require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const db = require('./db');
const { MercadoPagoConfig, Payment } = require('mercadopago');
const admin = require('firebase-admin');

// Initialize Firebase Admin (mocked via env config without a full cert file, as the user only gave us frontend keys)
// Note: In production you'd use a service account key JSON. Here we assume generic token validation.
if (!admin.apps.length) {
    admin.initializeApp({
        projectId: process.env.FIREBASE_PROJECT_ID
    });
}

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Mercado Pago configuration
const client = new MercadoPagoConfig({ accessToken: process.env.MP_ACCESS_TOKEN });
const payment = new Payment(client);

// Authentication Middleware
const verifyToken = async (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Unauthorized' });
    }
    const token = authHeader.split('Bearer ')[1];
    try {
        const decodedToken = await admin.auth().verifyIdToken(token);
        req.user = decodedToken;
        next();
    } catch (error) {
        console.error("Token verification failed:", error);
        return res.status(401).json({ error: 'Unauthorized' });
    }
};

// Auth Route: Sync user in DB
app.post('/api/auth', verifyToken, (req, res) => {
    const { uid, email, name } = req.user;
    db.get('SELECT * FROM users WHERE id = ?', [uid], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        if (row) {
            res.json({ message: 'User exists', plan: row.plan });
        } else {
            db.run('INSERT INTO users (id, email, name) VALUES (?, ?, ?)', [uid, email, name], (err) => {
                if (err) return res.status(500).json({ error: err.message });
                res.json({ message: 'User created', plan: 'FREE' });
            });
        }
    });
});

// User Route: Get user profile
app.get('/api/user', verifyToken, (req, res) => {
    db.get('SELECT * FROM users WHERE id = ?', [req.user.uid], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!row) return res.status(404).json({ error: 'User not found' });
        res.json(row);
    });
});

// Payment Route
app.post('/api/pay', verifyToken, async (req, res) => {
    try {
        const body = {
            transaction_amount: 5.00,
            token: req.body.token,
            description: 'CustomerFlow Analytics - Pro Plan',
            installments: req.body.installments || 1,
            payment_method_id: req.body.payment_method_id,
            issuer_id: req.body.issuer_id,
            payer: {
                email: req.user.email,
            }
        };

        const paymentResponse = await payment.create({ body });

        // Log payment in DB
        db.run('INSERT INTO payments (user_id, payment_id, status, amount) VALUES (?, ?, ?, ?)',
            [req.user.uid, paymentResponse.id, paymentResponse.status, 5.00]);

        if (paymentResponse.status === 'approved') {
            // Update user to PRO
            db.run('UPDATE users SET plan = ?, pro_since = CURRENT_TIMESTAMP WHERE id = ?', ['PRO', req.user.uid], (err) => {
                if (err) {
                    console.error("Error updating user plan", err);
                    return res.status(500).json({ error: 'Payment approved but failed to update user plan.' });
                }
                res.json({ message: 'Payment successful, user upgraded to PRO', status: paymentResponse.status, plan: 'PRO' });
            });
        } else {
            res.json({ message: 'Payment processed', status: paymentResponse.status });
        }
    } catch (error) {
        console.error("Payment error:", error);
        res.status(500).json({ error: 'Failed to process payment' });
    }
});

// Friendly URLs for HTML pages
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/dashboard', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'dashboard.html'));
});

app.get('/upgrade', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'upgrade.html'));
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});