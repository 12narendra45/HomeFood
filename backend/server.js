/**
 * server.js
 * ----------------------------------------------------
 * Express Application Entry Point
 * Homemade Food Pre-Order & Subscription Platform Backend (Vijayawada Pilot)
 * 
 * Maps all 11 Feature Modules cleanly:
 * 1.  /auth               - Authentication (OTP, JWT, Refresh, Profile)
 * 2.  /users              - Profile & Saved Addresses
 * 3.  /service-areas      - Service Areas & Delivery Slots
 * 4.  /menu               - Master Menu & Daily Availability
 * 5.  /checkout           - Cart Price Calculation & Validation
 * 6.  /orders             - Order Placement, Tracking & Cancellation
 * 7.  /payments           - Payments & Webhooks
 * 8.  /subscriptions      - Plans & Recurring Subscriptions
 * 9.  /kitchen            - Cook Orders & Dish Production Summary
 * 10. /delivery           - Driver Assignments & Status
 * 11. /admin              - Complete Business Dashboard & Operations
 */

const dotenv = require('dotenv');
dotenv.config();

const express = require('express');
const cors = require('cors');

// Import Feature Route Modules
const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const { serviceAreaRouter, slotRouter } = require('./routes/serviceAreaRoutes');
const menuRoutes = require('./routes/menuRoutes');
const checkoutRoutes = require('./routes/checkoutRoutes');
const orderRoutes = require('./routes/orderRoutes');
const { paymentRouter, webhookRouter } = require('./routes/paymentRoutes');
const { subscriptionRouter, planRouter } = require('./routes/subscriptionRoutes');
const kitchenRoutes = require('./routes/kitchenRoutes');
const deliveryRoutes = require('./routes/deliveryRoutes');
const adminRoutes = require('./routes/adminRoutes');

// Import Error Middleware
const { errorHandler } = require('./middlewares/errorHandler');

const app = express();

// ----------------------------------------------------
// 1. Core Middlewares
// ----------------------------------------------------
app.use(cors());
app.use(express.json({ limit: '6mb' }));

// Request logger for terminal visibility
app.use((req, res, next) => {
    console.log(`📡 [${new Date().toLocaleTimeString()}] ${req.method} ${req.originalUrl}`);
    next();
});

// ----------------------------------------------------
// 2. Health & Documentation Root Route
// ----------------------------------------------------
app.get('/api/health', (req, res) => {
    res.status(200).json({
        status: 'UP',
        service: 'HomeFood Backend API',
        location: 'Vijayawada Pilot',
        timestamp: new Date().toISOString(),
    });
});

app.get('/', (req, res) => {
    res.status(200).json({
        project: 'HomeFood - Pre-Order & Subscription Backend API',
        pilot_location: 'Vijayawada, Andhra Pradesh',
        modules: {
            auth: '/auth (send-otp, verify-otp, me)',
            users: '/users (profile, addresses)',
            service_areas: '/service-areas & /delivery-slots',
            menu: '/menu (date query support, categories, details)',
            checkout: '/checkout (quote, validate)',
            orders: '/orders (place, list, tracking, cancel)',
            payments: '/payments (create-order, verify) & /webhooks/payments',
            subscriptions: '/subscriptions & /subscription-plans',
            kitchen: '/kitchen (orders, production-summary)',
            delivery: '/delivery (my-assignments, status)',
            admin: '/admin (dashboard, menu, orders, subscriptions, expenses, settings)',
            health: '/api/health',
        },
        version: '2.0.0',
    });
});

// ----------------------------------------------------
// 3. Mount All 11 Feature Modules
// ----------------------------------------------------
app.use('/auth', authRoutes);
app.use('/users', userRoutes);
app.use('/service-areas', serviceAreaRouter);
app.use('/delivery-slots', slotRouter);
app.use('/menu', menuRoutes);
app.use('/checkout', checkoutRoutes);
app.use('/orders', orderRoutes);
app.use('/payments', paymentRouter);
app.use('/webhooks', webhookRouter);
app.use('/subscriptions', subscriptionRouter);
app.use('/subscription-plans', planRouter);
app.use('/kitchen', kitchenRoutes);
app.use('/delivery', deliveryRoutes);
app.use('/admin', adminRoutes);

// ----------------------------------------------------
// 4. 404 Route Handler
// ----------------------------------------------------
app.use((req, res, next) => {
    res.status(404);
    next(new Error(`Route not found: ${req.originalUrl}`));
});

// ----------------------------------------------------
// 5. Global Centralized Error Handler
// ----------------------------------------------------
app.use(errorHandler);

// ----------------------------------------------------
// 6. Start Server
// ----------------------------------------------------
const PORT = parseInt(process.env.PORT, 10) || 5000;

app.listen(PORT, () => {
    console.log(`\n=================================================`);
    console.log(`🚀 HomeFood Server running on port ${PORT}`);
    console.log(`👉 API Base URL: http://localhost:${PORT}`);
    console.log(`👉 Health Check: http://localhost:${PORT}/api/health`);
    console.log(`👉 Menu:         http://localhost:${PORT}/menu`);
    console.log(`👉 Kitchen Tally:http://localhost:${PORT}/kitchen/production-summary`);
    console.log(`=================================================\n`);
});
