const express = require('express');
const router = express.Router();
const { getSetting, upsertSetting } = require('../controllers/settingController');
const { protect, isAdmin } = require('../middleware/auth');

router.get('/:key', getSetting);
router.put('/:key', protect, isAdmin, upsertSetting);

module.exports = router;
