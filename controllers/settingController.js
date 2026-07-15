const Setting = require('../models/Setting');
const { sendSuccess, sendError } = require('../utils/response');

// @GET /api/settings/:key — Public
const getSetting = async (req, res, next) => {
  try {
    const setting = await Setting.findOne({ key: req.params.key });
    if (!setting) return sendError(res, 404, 'Setting not found');
    return sendSuccess(res, 200, 'Setting fetched', { setting });
  } catch (error) { next(error); }
};

// @PUT /api/settings/:key — Admin
const upsertSetting = async (req, res, next) => {
  try {
    const { value, description } = req.body;
    const setting = await Setting.findOneAndUpdate(
      { key: req.params.key },
      { value, description: description || '' },
      { new: true, upsert: true, runValidators: true }
    );
    return sendSuccess(res, 200, 'Setting saved', { setting });
  } catch (error) { next(error); }
};

module.exports = { getSetting, upsertSetting };
