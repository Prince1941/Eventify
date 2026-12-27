import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    passwordResetTokenHash: {
      type: String,
      select: false,
    },
    passwordResetExpiresAt: {
      type: Date,
      select: false,
    },
    role: {
      type: String,
      enum: ['student', 'admin', 'organizer'],
      default: 'student',
      required: true,
    },
    managedEventIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Event',
      },
    ],
    department: {
      type: String,
      default: '',
      trim: true,
    },
    year: {
      type: String,
      default: '',
      trim: true,
    },
    title: {
      type: String,
      default: '',
      trim: true,
    },
    phone: {
      type: String,
      default: '',
      trim: true,
    },
    usn: {
      type: String,
      default: '',
      uppercase: true,
      trim: true,
    },
    college: {
      type: String,
      default: '',
      trim: true,
    },
    state: {
      type: String,
      default: '',
      trim: true,
      index: true,
    },
    city: {
      type: String,
      default: '',
      trim: true,
      index: true,
    },
    collegeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'College',
      default: null,
      index: true,
    },
    collegeName: {
      type: String,
      default: '',
      trim: true,
    },
    collegeSubmissionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CollegeSubmission',
      default: null,
      index: true,
    },
    collegeSelectionType: {
      type: String,
      enum: ['', 'verified_directory', 'custom_pending', 'legacy'],
      default: '',
    },
    collegeVerificationStatus: {
      type: String,
      enum: ['', 'verified', 'pending', 'rejected'],
      default: '',
      index: true,
    },
    collegeRejectionReason: {
      type: String,
      default: '',
      trim: true,
    },
    notificationPreferences: {
      emailReminders: { type: Boolean, default: true },
      inAppReminders: { type: Boolean, default: true },
      eventUpdatesEmail: { type: Boolean, default: true },
      teamFinderUpdates: { type: Boolean, default: true },
      certificateEmails: { type: Boolean, default: true },
    },
    interests: {
      type: [String],
      default: [],
    },
    skills: {
      type: [String],
      default: [],
    },
    savedEventIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Event',
      },
    ],
    exploredCategories: {
      type: Map,
      of: Number,
      default: {},
    },
    leaderboardPrivacy: {
      showName: { type: Boolean, default: true },
      showDepartment: { type: Boolean, default: true },
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_, ret) => {
        ret.id = ret._id.toString();
        delete ret.passwordHash;
        delete ret.passwordResetTokenHash;
        delete ret.passwordResetExpiresAt;
        delete ret.__v;
        return ret;
      },
    },
  }
);

export const User = mongoose.model('User', userSchema);
