const ReturnRequest = require('../models/ReturnRequest');
const Order = require('../models/Order');
const Product = require('../models/Product');
const { sendSuccess, sendError, sendPaginated } = require('../utils/response');

// @POST /api/returns — User creates return request
const createReturn = async (req, res, next) => {
  try {
    const { orderId, reason } = req.body;
    const order = await Order.findOne({ _id: orderId, user: req.user._id });
    if (!order) return sendError(res, 404, 'Order not found');
    if (order.orderStatus !== 'delivered') {
      return sendError(res, 400, 'Return is only available for delivered orders');
    }
    if (!order.returnEligibleUntil || new Date() > order.returnEligibleUntil) {
      return sendError(res, 400, 'Return window has expired (7 days after delivery)');
    }
    // Check if return already exists
    const existing = await ReturnRequest.findOne({ order: orderId });
    if (existing) return sendError(res, 400, 'A return request already exists for this order');

    const returnReq = await ReturnRequest.create({
      order: orderId,
      user: req.user._id,
      reason,
    });
    return sendSuccess(res, 201, 'Return request submitted', { returnRequest: returnReq });
  } catch (error) { next(error); }
};

// @GET /api/returns/my — User's return requests
const getMyReturns = async (req, res, next) => {
  try {
    const returns = await ReturnRequest.find({ user: req.user._id })
      .populate('order', 'orderNumber totalAmount items')
      .sort({ createdAt: -1 });
    return sendSuccess(res, 200, 'Returns fetched', { returns });
  } catch (error) { next(error); }
};

// @GET /api/returns — Admin: all returns
const getAllReturns = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, status } = req.query;
    const query = status ? { status } : {};
    const skip = (Number(page) - 1) * Number(limit);
    const [returns, total] = await Promise.all([
      ReturnRequest.find(query)
        .populate('user', 'name email mobile')
        .populate('order', 'orderNumber totalAmount items')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Number(limit)),
      ReturnRequest.countDocuments(query),
    ]);
    return sendPaginated(res, returns, total, page, limit, 'Returns fetched');
  } catch (error) { next(error); }
};

// @PUT /api/returns/:id/status — Admin: approve/reject
const updateReturnStatus = async (req, res, next) => {
  try {
    const { status, adminNotes } = req.body;
    if (!['approved', 'rejected', 'completed'].includes(status)) {
      return sendError(res, 400, 'Invalid status. Use: approved, rejected, or completed');
    }
    const returnReq = await ReturnRequest.findById(req.params.id);
    if (!returnReq) return sendError(res, 404, 'Return request not found');
    if (returnReq.status !== 'pending' && status !== 'completed') {
      return sendError(res, 400, 'This return has already been processed');
    }

    const previousStatus = returnReq.status;
    returnReq.status = status;
    if (adminNotes) returnReq.adminNotes = adminNotes;
    if (['approved', 'rejected', 'completed'].includes(status)) {
      returnReq.resolvedAt = new Date();
    }
    await returnReq.save();

    // When the returned goods are received back (completed), add the quantities
    // back to product stock. Restock every item in the order (multi-product safe),
    // and only once — guard against a repeated "completed" call double-counting.
    let restocked = [];
    if (status === 'completed' && previousStatus !== 'completed') {
      const order = await Order.findById(returnReq.order);
      if (order) {
        for (const item of order.items) {
          if (!item.product) continue;
          await Product.findByIdAndUpdate(item.product, { $inc: { stock: item.quantity } });
          restocked.push({ product: item.product, name: item.name, quantity: item.quantity });
        }
      }
    }

    return sendSuccess(res, 200, `Return request ${status}`, { returnRequest: returnReq, restocked });
  } catch (error) { next(error); }
};

// @GET /api/returns/order/:orderId — Get return for specific order
const getReturnByOrder = async (req, res, next) => {
  try {
    // Scope to the requesting user to prevent reading others' return requests (IDOR)
    const returnReq = await ReturnRequest.findOne({ order: req.params.orderId, user: req.user._id });
    return sendSuccess(res, 200, 'Return fetched', { returnRequest: returnReq });
  } catch (error) { next(error); }
};

module.exports = { createReturn, getMyReturns, getAllReturns, updateReturnStatus, getReturnByOrder };
