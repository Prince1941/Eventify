import mongoose from 'mongoose';

const wishlistItemSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
      index: true,
    },
    deadlineReminderEnabled: {
      type: Boolean,
      default: true,
    },
    notifyBeforeDeadlineHours: {
      type: Number,
      default: 24,
      min: 1,
      max: 168,
    },
    lastReminderSentForDeadline: {
      type: String,
      default: '',
      trim: true,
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

wishlistItemSchema.index({ userId: 1, eventId: 1 }, { unique: true });

export const WishlistItem = mongoose.model('WishlistItem', wishlistItemSchema);
