import mongoose from 'mongoose';

const pointTransactionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    studentEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    sourceType: {
      type: String,
      enum: ['attendance', 'volunteer', 'competition', 'challenge', 'manual'],
      required: true,
      index: true,
    },
    // Unique idempotency key per user (e.g. "attendance:<eventId>", "volunteer:<appId>")
    sourceKey: {
      type: String,
      required: true,
      trim: true,
    },
    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      default: null,
      index: true,
    },
    points: {
      type: Number,
      required: true,
      min: 1,
    },
    reason: {
      type: String,
      required: true,
      trim: true,
      maxlength: 300,
    },
    monthKey: {
      type: String,
      required: true,
      index: true,
    },
    semesterKey: {
      type: String,
      required: true,
      index: true,
    },
    awardedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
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

pointTransactionSchema.index({ userId: 1, sourceKey: 1 }, { unique: true });
pointTransactionSchema.index({ userId: 1, createdAt: -1 });
pointTransactionSchema.index({ semesterKey: 1, userId: 1 });
pointTransactionSchema.index({ monthKey: 1, userId: 1 });

export const PointTransaction = mongoose.model(
  'PointTransaction',
  pointTransactionSchema
);
