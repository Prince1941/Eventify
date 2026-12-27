import mongoose from 'mongoose';

const certificateHistorySchema = new mongoose.Schema(
  {
    action: {
      type: String,
      enum: ['issued', 'reissued', 'revoked', 'exception_authorized'],
      required: true,
    },
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    actorName: { type: String, default: '', trim: true },
    reason: { type: String, default: '', trim: true },
    certificateCode: { type: String, default: '', trim: true },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const certificateSchema = new mongoose.Schema(
  {
    certificateCode: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
      index: true,
    },
    registrationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Registration',
      default: null,
    },
    volunteerApplicationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'VolunteerApplication',
      default: null,
    },
    certificateCategory: {
      type: String,
      enum: ['participant', 'volunteer'],
      default: 'participant',
    },
    volunteerRole: {
      type: String,
      default: '',
      trim: true,
    },
    registrationCode: {
      type: String,
      default: '',
      trim: true,
    },
    teamName: {
      type: String,
      default: '',
      trim: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    recipientName: {
      type: String,
      required: true,
      trim: true,
    },
    recipientEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    usn: {
      type: String,
      default: '',
      uppercase: true,
      trim: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    organizerName: {
      type: String,
      default: '',
      trim: true,
    },
    institutionName: {
      type: String,
      default: 'Eventify Institute of Technology',
      trim: true,
    },
    signatoryName: {
      type: String,
      default: 'Dr. Meera Nair',
      trim: true,
    },
    signatoryTitle: {
      type: String,
      default: 'Dean of Student Affairs & Events',
      trim: true,
    },
    status: {
      type: String,
      enum: ['active', 'revoked'],
      default: 'active',
      index: true,
    },
    manualException: {
      type: Boolean,
      default: false,
    },
    exceptionReason: {
      type: String,
      default: '',
      trim: true,
    },
    issuedAt: {
      type: Date,
      default: Date.now,
    },
    issuedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    issuedByName: {
      type: String,
      default: '',
      trim: true,
    },
    revokedAt: {
      type: Date,
      default: null,
    },
    revokedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    revokedReason: {
      type: String,
      default: '',
      trim: true,
    },
    history: {
      type: [certificateHistorySchema],
      default: [],
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_, ret) => {
        ret.id = ret._id.toString();
        delete ret.__v;
        return ret;
      },
    },
  }
);

certificateSchema.index(
  { eventId: 1, recipientEmail: 1, certificateCategory: 1 },
  { unique: true }
);

export const Certificate = mongoose.model('Certificate', certificateSchema);
