import mongoose from 'mongoose';

const collegeAuditLogSchema = new mongoose.Schema(
  {
    action: {
      type: String,
      enum: [
        'COLLEGE_IMPORTED',
        'COLLEGE_CREATED',
        'COLLEGE_UPDATED',
        'COLLEGE_ACTIVATED',
        'COLLEGE_DEACTIVATED',
        'SUBMISSION_CREATED',
        'SUBMISSION_APPROVED',
        'SUBMISSION_REJECTED',
        'SUBMISSION_MERGED',
      ],
      required: true,
      index: true,
    },
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    actorRole: {
      type: String,
      default: 'system',
      trim: true,
    },
    actorName: {
      type: String,
      default: '',
      trim: true,
    },
    collegeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'College',
      default: null,
      index: true,
    },
    submissionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CollegeSubmission',
      default: null,
      index: true,
    },
    reason: {
      type: String,
      default: '',
      trim: true,
      maxlength: 500,
    },
    details: {
      type: mongoose.Schema.Types.Mixed,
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

export const CollegeAuditLog = mongoose.model(
  'CollegeAuditLog',
  collegeAuditLogSchema
);
