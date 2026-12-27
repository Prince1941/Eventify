import mongoose from 'mongoose';

const userBadgeSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    badgeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Badge',
      required: true,
      index: true,
    },
    badgeCode: {
      type: String,
      required: true,
      trim: true,
    },
    awardedType: {
      type: String,
      enum: ['automatic', 'manual'],
      default: 'automatic',
    },
    reason: {
      type: String,
      default: '',
      trim: true,
      maxlength: 300,
    },
    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      default: null,
    },
    awardedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    awardedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_, ret) => {
        ret.id = ret._id.toString();
        if (ret.badgeId && typeof ret.badgeId === 'object' && ret.badgeId._id) {
          ret.badge = ret.badgeId;
          ret.badgeId = ret.badgeId._id.toString();
        } else if (ret.badgeId) {
          ret.badgeId = ret.badgeId.toString();
        }
        ret.userId = ret.userId?.toString();
        delete ret.__v;
        return ret;
      },
    },
  }
);

userBadgeSchema.index({ userId: 1, badgeId: 1 }, { unique: true });

export const UserBadge = mongoose.model('UserBadge', userBadgeSchema);
