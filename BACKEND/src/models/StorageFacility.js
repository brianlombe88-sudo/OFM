const mongoose = require('mongoose');

const StorageFacilitySchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  marketName: { type: String, required: true, trim: true, maxlength: 120 },
  location: {
    province: { type: String, required: true, trim: true, maxlength: 100 },
    district: { type: String, required: true, trim: true, maxlength: 100 },
    town: { type: String, required: true, trim: true, maxlength: 100 },
    address: { type: String, required: true, trim: true, maxlength: 300 }
  },
  contactPhone: { type: String, trim: true, maxlength: 40 },
  capacity: { type: Number, required: true, min: 0.01 },
  capacityUnit: { type: String, required: true, trim: true, maxlength: 30 },
  reservedCapacity: { type: Number, default: 0, min: 0 },
  agents: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  status: { type: String, enum: ['pending', 'active', 'suspended'], default: 'pending', index: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
}, { timestamps: true });

StorageFacilitySchema.index({ status: 1, 'location.province': 1, marketName: 1 });
module.exports = mongoose.model('StorageFacility', StorageFacilitySchema);
