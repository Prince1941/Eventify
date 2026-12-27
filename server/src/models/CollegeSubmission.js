import mongoose from 'mongoose';

const submissionAuditEntrySchema = new mongoose.Schema(
  {
    action: { type: String, required: true, trim: true },
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    actorName: { type: String, default: '', trim: true },
    note: { type: String, default: '', trim: true },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const collegeSubmissionSchema = new mongoose.Schema(
  {
    submittedName: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 260,
    },
    normalizedName: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    state: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    normalizedState: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    city: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    normalizedCity: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    submittedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    submitterIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'merged'],
      default: 'pending',
      index: true,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    rejectionReason: {
      type: String,
      default: '',
      trim: true,
      maxlength: 500,
    },
    linkedCollegeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'College',
      default: null,
    },
    auditTrail: {
      type: [submissionAuditEntrySchema],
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

collegeSubmissionSchema.index({
  normalizedName: 1,
  normalizedState: 1,
  normalizedCity: 1,
  status: 1,
});

export const CollegeSubmission = mongoose.model(
  'CollegeSubmission',
  collegeSubmissionSchema
);
