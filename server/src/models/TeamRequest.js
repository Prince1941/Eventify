import mongoose from 'mongoose';

const teamRequestSchema = new mongoose.Schema(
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
    authorName: {
      type: String,
      required: true,
      trim: true,
    },
    authorEmail: {
      type: String,
      required: true,
      lowercase: true,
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
    requestType: {
      type: String,
      enum: ['looking_for_team', 'looking_for_members'],
      default: 'looking_for_team',
    },
    skills: {
      type: [String],
      default: [],
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    status: {
      type: String,
      enum: ['open', 'matched', 'closed'],
      default: 'open',
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_, ret) => {
        ret.id = ret._id.toString();
        ret.userId = ret.userId?.toString();
        ret.eventId = ret.eventId?.toString();
        delete ret.__v;
        return ret;
      },
    },
  }
);

export const TeamRequest = mongoose.model('TeamRequest', teamRequestSchema);
