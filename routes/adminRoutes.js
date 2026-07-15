const express = require('express');
const router = express.Router();
const { getDashboardStats, getUsers, updateUserStatus } = require('../controllers/adminController');
const { protect, isAdmin } = require('../middleware/auth');

router.use(protect, isAdmin);
router.get('/dashboard', getDashboardStats);
router.get('/users', getUsers);
router.put('/users/:id/status', updateUserStatus);

module.exports = router;
