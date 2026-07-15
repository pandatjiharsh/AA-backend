const Address = require('../models/Address');
const { sendSuccess, sendError } = require('../utils/response');

const getAddresses = async (req, res, next) => {
  try {
    const addresses = await Address.find({ user: req.user._id }).sort({ isDefault: -1 });
    return sendSuccess(res, 200, 'Addresses fetched', { addresses });
  } catch (error) { next(error); }
};

const addAddress = async (req, res, next) => {
  try {
    const { fullName, phone, addressLine1, addressLine2, city, state, pincode, type, isDefault } = req.body;
    if (isDefault) {
      await Address.updateMany({ user: req.user._id }, { isDefault: false });
    }
    const address = await Address.create({ user: req.user._id, fullName, phone, addressLine1, addressLine2, city, state, pincode, type, isDefault });
    return sendSuccess(res, 201, 'Address added', { address });
  } catch (error) { next(error); }
};

const updateAddress = async (req, res, next) => {
  try {
    const { isDefault, ...rest } = req.body;
    if (isDefault) {
      await Address.updateMany({ user: req.user._id }, { isDefault: false });
    }
    const address = await Address.findOneAndUpdate({ _id: req.params.id, user: req.user._id }, { ...rest, isDefault }, { new: true, runValidators: true });
    if (!address) return sendError(res, 404, 'Address not found');
    return sendSuccess(res, 200, 'Address updated', { address });
  } catch (error) { next(error); }
};

const deleteAddress = async (req, res, next) => {
  try {
    const address = await Address.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!address) return sendError(res, 404, 'Address not found');
    return sendSuccess(res, 200, 'Address deleted');
  } catch (error) { next(error); }
};

const setDefaultAddress = async (req, res, next) => {
  try {
    await Address.updateMany({ user: req.user._id }, { isDefault: false });
    const address = await Address.findOneAndUpdate({ _id: req.params.id, user: req.user._id }, { isDefault: true }, { new: true });
    if (!address) return sendError(res, 404, 'Address not found');
    return sendSuccess(res, 200, 'Default address set', { address });
  } catch (error) { next(error); }
};

module.exports = { getAddresses, addAddress, updateAddress, deleteAddress, setDefaultAddress };
