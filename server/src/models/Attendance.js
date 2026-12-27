import mongoose from 'mongoose';

const auditEntrySchema = new mongoose.Schema(
  {
    action: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: ['present', 'absent', 'checked-in'],
      required: true,
    },
    method: {
      type: String,
      enum: ['qr_scan', 'manual'],
      required: true,
    },
    reason: { type: String, default: '', trim: true },
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    actorName: { type: String, default: '', trim: true },
    actorRole: { type: String, default: 'admin', trim: true },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const attendanceSchema = new mongoose.Schema(
  {
    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
      index: true,
    },
    registrationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Registration',
      required: true,
      index: true,
    },
    registrationCode: {
      type: String,
      default: '',
      trim: true,
    },
    registrationType: {
      type: String,
      enum: ['individual', 'team'],
      default: 'individual',
    },
    teamName: {
      type: String,
      default: '',
      trim: true,
    },
    participantName: {
      type: String,
      required: true,
      trim: true,
    },
    participantEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    usn: {
      type: String,
      default: '',
      uppercase: true,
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
    status: {
      type: String,
      enum: ['present', 'absent', 'checked-in'],
      default: 'checked-in',
    },
    method: {
      type: String,
      enum: ['qr_scan', 'manual'],
      default: 'manual',
    },
    reason: {
      type: String,
      default: '',
      trim: true,
    },
    checkedInAt: {
      type: Date,
      default: Date.now,
    },
    markedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    markedByName: {
      type: String,
      default: '',
      trim: true,
    },
    markedByRole: {
      type: String,
      default: 'admin',
      trim: true,
    },
    auditLog: {
      type: [auditEntrySchema],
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

attendanceSchema.index(
  { eventId: 1, registrationId: 1, participantEmail: 1 },
  { unique: true }
);
attendanceSchema.index({ eventId: 1, status: 1, checkedInAt: -1 });
attendanceSchema.index({ department: 1, status: 1 });

export const Attendance = mongoose.model('Attendance', attendanceSchema);
