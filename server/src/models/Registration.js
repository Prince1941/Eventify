import mongoose from 'mongoose';

const participantSubSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, default: '', trim: true },
    usn: { type: String, default: '', uppercase: true, trim: true },
    department: { type: String, default: '', trim: true },
    academicYear: { type: String, default: '', trim: true },
    college: { type: String, default: '', trim: true },
    collegeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'College',
      default: null,
    },
    state: { type: String, default: '', trim: true },
    city: { type: String, default: '', trim: true },
    collegeVerificationStatus: { type: String, default: '', trim: true },
  },
  { _id: false }
);

const registrationSchema = new mongoose.Schema(
  {
    registrationCode: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    legacyId: {
      type: String,
      trim: true,
      index: true,
      sparse: true,
    },
    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
      index: true,
    },
    submittedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    submittedByEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    registrationType: {
      type: String,
      enum: ['individual', 'team'],
      required: true,
    },
    teamName: {
      type: String,
      default: '',
      trim: true,
    },
    teamDescription: {
      type: String,
      default: '',
      trim: true,
    },
    teamLeader: {
      type: participantSubSchema,
      default: null,
    },
    members: {
      type: [participantSubSchema],
      default: [],
    },
    participant: {
      type: participantSubSchema,
      default: null,
    },
    participantCount: {
      type: Number,
      required: true,
      min: 1,
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'cancelled'],
      default: 'pending',
      index: true,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: { createdAt: 'registeredAt', updatedAt: 'updatedAt' },
    toJSON: {
      transform: (_, ret) => {
        ret._id = ret._id.toString();
        ret.id = ret.registrationCode;
        if (ret.eventId && typeof ret.eventId === 'object' && ret.eventId._id) {
          ret.event = ret.eventId;
          ret.eventId = ret.eventId.id || ret.eventId._id.toString();
        } else if (ret.eventId) {
          ret.eventId = ret.eventId.toString();
        }
        ret.submittedByUserId = ret.submittedBy?.toString();
        const primary =
          ret.registrationType === 'team' ? ret.teamLeader : ret.participant;
        ret.studentId = ret.submittedByUserId;
        ret.studentName = primary?.name || '';
        ret.studentEmail = primary?.email || ret.submittedByEmail;
        ret.userEmail = ret.studentEmail;
        delete ret.__v;
        return ret;
      },
    },
  }
);

registrationSchema.index({ eventId: 1, status: 1 });
registrationSchema.index({ status: 1, registeredAt: -1 });
registrationSchema.index({ submittedByEmail: 1, status: 1 });
registrationSchema.index({ 'participant.email': 1 });
registrationSchema.index({ 'teamLeader.email': 1 });
registrationSchema.index({ 'members.email': 1 });

export const Registration = mongoose.model('Registration', registrationSchema);
