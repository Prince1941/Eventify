import mongoose from 'mongoose';

const emailDeliverySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: ['not_requested', 'pending', 'sent', 'failed', 'skipped'],
      default: 'not_requested',
    },
    to: { type: String, default: '', trim: true },
    providerMessageId: { type: String, default: '', trim: true },
    attempts: { type: Number, default: 0 },
    sentAt: { type: Date, default: null },
    error: { type: String, default: '', trim: true },
  },
  { _id: false }
);

const notificationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: [
        'registration',
        'status',
        'event',
        'team',
        'certificate',
        'reminder',
        'pass',
        'attendance',
        'security',
        'waitlist',
        'announcement',
        'venue',
        'badge',
        'volunteer',
        'leaderboard',
        'COLLEGE_SUBMISSION',
        'info',
      ],
      default: 'info',
    },
    category: {
      type: String,
      enum: [
        'registration',
        'approval',
        'college_submission',
        'team',
        'event_update',
        'reminder',
        'pass',
        'certificate',
        'attendance',
        'security',
        'waitlist',
        'announcement',
        'venue',
        'wishlist',
        'badge',
        'volunteer',
        'leaderboard',
        'general',
      ],
      default: 'general',
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    read: {
      type: Boolean,
      default: false,
      index: true,
    },
    readAt: {
      type: Date,
      default: null,
    },
    actionUrl: {
      type: String,
      default: '',
      trim: true,
    },
    actionLabel: {
      type: String,
      default: '',
      trim: true,
    },
    isCritical: {
      type: Boolean,
      default: false,
    },
    // Optional idempotency key per user to prevent duplicate notifications & duplicate emails
    eventKey: {
      type: String,
      trim: true,
      default: undefined,
    },
    relatedEventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      default: null,
    },
    relatedRegistrationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Registration',
      default: null,
    },
    relatedSubmissionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CollegeSubmission',
      default: null,
      index: true,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    emailDelivery: {
      type: emailDeliverySchema,
      default: () => ({ status: 'not_requested' }),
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

notificationSchema.index(
  { userId: 1, eventKey: 1 },
  {
    unique: true,
    partialFilterExpression: { eventKey: { $type: 'string' } },
  }
);

export const Notification = mongoose.model('Notification', notificationSchema);
