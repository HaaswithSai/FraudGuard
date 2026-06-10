const mongoose = require('mongoose');

const LocationSubSchema = new mongoose.Schema({
  city: { type: String, default: 'Unknown' },
  country: { type: String, default: 'Unknown' },
  time: { type: String, default: 'Unknown' },
  ip: { type: String, default: 'Unknown' },
  lat: { type: Number },
  lon: { type: Number }
}, { _id: false });

const DeviceSubSchema = new mongoose.Schema({
  type: { type: String, default: 'Unknown' }, // Desktop, Mobile, Tablet
  browser: { type: String, default: 'Unknown' },
  os: { type: String, default: 'Unknown' },
  platform: { type: String, default: 'Unknown' },
  resolution: { type: String, default: 'Unknown' },
  fingerprintSimilarity: { type: Number, default: 100 } // percentage 0-100
}, { _id: false });

const TelemetrySubSchema = new mongoose.Schema({
  rawIp: { type: String, default: '' },
  fingerprint: {
    userAgent: { type: String, default: '' },
    platform: { type: String, default: '' },
    resolution: { type: String, default: '' },
    hardwareConcurrency: { type: Number, default: 0 }
  },
  features: [{ type: Number }],
  trustedDevicesCount: { type: Number, default: 0 }
}, { _id: false });

const LoginEventSchema = new mongoose.Schema({
  telemetry: {
    type: TelemetrySubSchema
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  username: {
    type: String,
    required: true,
    index: true
  },
  timestamp: {
    type: Date,
    default: Date.now,
    index: true
  },
  ip: {
    type: String,
    required: true
  },
  riskLevel: {
    type: String,
    enum: ['Low', 'Medium', 'High'],
    required: true
  },
  riskScore: {
    type: Number,
    required: true,
    min: 0.0,
    max: 1.0
  },
  deviceSimilarity: {
    type: Number,
    required: true,
    min: 0.0,
    max: 1.0
  },
  device: {
    type: DeviceSubSchema,
    required: true
  },
  loc1: {
    type: LocationSubSchema,
    required: true
  },
  loc2: {
    type: LocationSubSchema,
    required: true
  },
  distance: {
    type: Number,
    default: 0
  },
  timeDelta: {
    type: Number, // in minutes
    default: 0
  },
  speed: {
    type: Number, // in km/h
    default: 0
  },
  isImpossible: {
    type: Boolean,
    default: false
  },
  status: {
    type: String,
    enum: ['Granted', 'OTP_Pending', 'Email_Pending', 'Blocked'],
    default: 'Granted'
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('LoginEvent', LoginEventSchema);
