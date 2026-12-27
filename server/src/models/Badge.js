import mongoose from 'mongoose';

const badgeSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 300,
    },
    icon: {
      type: String,
      default: 'award',
      trim: true,
    },
    color: {
      type: String,
      default: 'indigo',
      trim: true,
    },
    category: {
      type: String,
      enum: ['attendance', 'volunteer', 'team', 'competition', 'special'],
      default: 'attendance',
    },
    criteriaType: {
      type: String,
      enum: [
        'events_attended',
        'volunteer_completed',
        'team_events_attended',
        'total_points',
        'competition_wins',
        'manual',
      ],
      default: 'events_attended',
    },
    threshold: {
      type: Number,
      default: 1,
      min: 1,
    },
    requirementText: {
      type: String,
      default: '',
      trim: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    createdBy: {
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
        delete ret.__v;
        return ret;
      },
    },
  }
);

export const Badge = mongoose.model('Badge', badgeSchema);
