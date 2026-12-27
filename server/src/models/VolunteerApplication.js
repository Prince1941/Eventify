import mongoose from 'mongoose';

const volunteerAuditSchema = new mongoose.Schema(
  {
    action: { type: String, required: true, trim: true },
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    actorName: { type: String, default: '', trim: true },
    note: { type: String, default: '', trim: true },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const volunteerApplicationSchema = new mongoose.Schema(
  {
    applicationCode: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    opportunityId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'VolunteerOpportunity',
      required: true,
      index: true,
    },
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
    applicantName: {
      type: String,
      required: true,
      trim: true,
    },
    applicantEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    department: { type: String, default: '', trim: true },
    academicYear: { type: String, default: '', trim: true },
    usn: { type: String, default: '', uppercase: true, trim: true },
    skills: { type: [String], default: [] },
    experience: { type: String, default: '', trim: true, maxlength: 1000 },
    preferredShift: { type: String, default: '', trim: true },
    status: {
      type: String,
      enum: [
        'pending',
        'approved',
        'rejected',
        'assigned',
        'accepted',
        'declined',
        'completed',
      ],
      default: 'pending',
      index: true,
    },
    assignedShiftName: { type: String, default: '', trim: true },
    assignedShiftDate: { type: String, default: '', trim: true },
    assignedShiftTime: { type: String, default: '', trim: true },
    assignmentNote: { type: String, default: '', trim: true },
    assignmentResponseAt: { type: Date, default: null },
    checkInAt: { type: Date, default: null },
    checkOutAt: { type: Date, default: null },
    hoursWorked: { type: Number, default: 0, min: 0 },
    completionVerified: { type: Boolean, default: false, index: true },
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    verifiedAt: { type: Date, default: null },
    verificationNote: { type: String, default: '', trim: true },
    certificateId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Certificate',
      default: null,
    },
    auditLog: {
      type: [volunteerAuditSchema],
      default: [],
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_, ret) => {
        ret.id = ret._id.toString();
        if (
          ret.opportunityId &&
          typeof ret.opportunityId === 'object' &&
          ret.opportunityId._id
        ) {
          ret.opportunity = ret.opportunityId;
          ret.opportunityId = ret.opportunityId._id.toString();
        } else if (ret.opportunityId) {
          ret.opportunityId = ret.opportunityId.toString();
        }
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

volunteerApplicationSchema.index(
  { opportunityId: 1, userId: 1 },
  { unique: true }
);
volunteerApplicationSchema.index({ eventId: 1, status: 1 });

export const VolunteerApplication = mongoose.model(
  'VolunteerApplication',
  volunteerApplicationSchema
);
