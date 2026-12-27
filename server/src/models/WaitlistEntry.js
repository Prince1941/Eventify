import mongoose from 'mongoose';

const waitlistParticipantSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, default: '', trim: true },
    usn: { type: String, default: '', uppercase: true, trim: true },
    department: { type: String, default: '', trim: true },
    academicYear: { type: String, default: '', trim: true },
    college: { type: String, default: '', trim: true },
  },
  { _id: false }
);

const waitlistEntrySchema = new mongoose.Schema(
  {
    waitlistCode: {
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
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    submittedByEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    registrationType: {
      type: String,
      enum: ['individual', 'team'],
      required: true,
    },
    teamName: {
      type: String,
      default: '',
      trim: true,
    },
    teamDescription: {
      type: String,
      default: '',
      trim: true,
    },
    teamLeader: {
      type: waitlistParticipantSchema,
      default: null,
    },
    members: {
      type: [waitlistParticipantSchema],
      default: [],
    },
    participant: {
      type: waitlistParticipantSchema,
      default: null,
    },
    participantCount: {
      type: Number,
      required: true,
      min: 1,
    },
    splitAllowed: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      enum: ['waiting', 'offered', 'accepted', 'expired', 'declined', 'cancelled'],
      default: 'waiting',
      index: true,
    },
    offerDeadlineHours: {
      type: Number,
      default: 24,
      min: 1,
      max: 168,
    },
    offeredAt: {
      type: Date,
      default: null,
    },
    offerExpiresAt: {
      type: Date,
      default: null,
      index: true,
    },
    convertedRegistrationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Registration',
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_, ret) => {
        ret.id = ret._id.toString();
        if (ret.eventId && typeof ret.eventId === 'object' && ret.eventId._id) {
          ret.event = ret.eventId;
          ret.eventId = ret.eventId._id.toString();
        } else if (ret.eventId) {
          ret.eventId = ret.eventId.toString();
        }
        ret.userId = ret.userId?.toString();
        delete ret.__v;
        return ret;
      },
    },
  }
);

waitlistEntrySchema.index({ eventId: 1, status: 1, createdAt: 1 });
waitlistEntrySchema.index(
  { eventId: 1, userId: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $in: ['waiting', 'offered'] } },
  }
);

export const WaitlistEntry = mongoose.model('WaitlistEntry', waitlistEntrySchema);
