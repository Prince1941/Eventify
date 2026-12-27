import mongoose from 'mongoose';

const reminderDispatchSchema = new mongoose.Schema(
  {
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
    offsetHours: {
      type: Number,
      required: true,
    },
    eventStartIso: {
      type: String,
      required: true,
      trim: true,
    },
    notificationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Notification',
      default: null,
    },
    sentAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

reminderDispatchSchema.index(
  { eventId: 1, userId: 1, offsetHours: 1, eventStartIso: 1 },
  { unique: true }
);

export const ReminderDispatch = mongoose.model(
  'ReminderDispatch',
  reminderDispatchSchema
);
