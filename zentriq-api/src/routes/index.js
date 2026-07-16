const { Router } = require('express');
const authRoutes = require('./auth');
const transactionRoutes = require('./transactions');
const dashboardRoutes = require('./dashboard');
const budgetRoutes = require('./budgets');
const categoryRoutes = require('./categories');
const accountRoutes = require('./accounts');
const goalRoutes = require('./goals');
const recurringRoutes = require('./recurring');
const reportRoutes = require('./reports');
const userRoutes = require('./users');
const maintenanceRoutes = require('./maintenance');
const notificationRoutes = require('./notifications');
const investmentRoutes = require('./investments');
const chatRoutes = require('./chat');

const router = Router();

// Endpoint de verificação de saúde (público, sem autenticação)
router.get('/health', (req, res) => res.json({ status: 'ok', timestamp: new Date().toISOString() }));

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/transactions', transactionRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/budgets', budgetRoutes);
router.use('/categories', categoryRoutes);
router.use('/accounts', accountRoutes);
router.use('/goals', goalRoutes);
router.use('/recurring', recurringRoutes);
router.use('/reports', reportRoutes);
router.use('/maintenance', maintenanceRoutes);
router.use('/notifications', notificationRoutes);
router.use('/investments', investmentRoutes);
router.use('/chat', chatRoutes);

module.exports = router;
