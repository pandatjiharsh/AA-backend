const express = require('express');
const router = express.Router();
const { createReturn, getMyReturns, getAllReturns, updateReturnStatus, getReturnByOrder } = require('../controllers/returnController');
const { protect, isAdmin } = require('../middleware/auth');

router.use(protect);
router.post('/', createReturn);
router.get('/my', getMyReturns);
router.get('/all', isAdmin, getAllReturns);
router.get('/order/:orderId', getReturnByOrder);
router.put('/:id/status', isAdmin, updateReturnStatus);

module.exports = router;
