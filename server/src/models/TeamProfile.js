import mongoose from 'mongoose';

const teamProfileSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    optedIn: {
      type: Boolean,
      default: false,
      index: true,
    },
    displayName: {
      type: String,
      required: true,
      trim: true,
    },
    department: {
      type: String,
      default: '',
      trim: true,
    },
    academicYear: {
      type: String,
      default: '',
      trim: true,
    },
    skills: {
      type: [String],
      default: [],
    },
    interests: {
      type: [String],
      default: [],
    },
    preferredTopics: {
      type: [String],
      default: [],
    },
    preferredRole: {
      type: String,
      default: 'Full-Stack Developer',
      trim: true,
    },
    availability: {
      type: String,
      enum: ['Weekdays', 'Weekends', 'Evenings', 'Flexible', 'Full-Time Hackathon'],
      default: 'Flexible',
    },
    preferredTeamSize: {
      type: Number,
      default: 4,
      min: 2,
      max: 10,
    },
    bio: {
      type: String,
      default: '',
      trim: true,
      maxlength: 300,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_, ret) => {
        ret.id = ret._id.toString();
        ret.userId = ret.userId?.toString();
        delete ret.__v;
        return ret;
      },
    },
  }
);

export const TeamProfile = mongoose.model('TeamProfile', teamProfileSchema);
