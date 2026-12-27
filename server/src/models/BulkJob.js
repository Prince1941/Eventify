import mongoose from 'mongoose';

const bulkItemResultSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    label: { type: String, default: '' },
    status: {
      type: String,
      enum: ['success', 'skipped', 'failed'],
      required: true,
    },
    message: { type: String, default: '' },
    data: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  { _id: false }
);

const bulkJobSchema = new mongoose.Schema(
  {
    jobCode: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    operationType: {
      type: String,
      enum: [
        'approve_registrations',
        'reject_registrations',
        'cancel_registrations',
        'notify_participants',
        'export_participants',
        'generate_certificates',
        'assign_volunteer_shifts',
        'publish_announcements',
      ],
      required: true,
      index: true,
    },
    requestedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    requestedByName: { type: String, default: '' },
    idempotencyKey: {
      type: String,
      default: null,
      index: true,
      sparse: true,
    },
    retryOfJobId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BulkJob',
      default: null,
    },
    status: {
      type: String,
      enum: ['queued', 'processing', 'completed', 'partial_failure', 'failed'],
      default: 'queued',
      index: true,
    },
    payloadSnapshot: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    totalRecords: { type: Number, default: 0, min: 0 },
    processedCount: { type: Number, default: 0, min: 0 },
    successCount: { type: Number, default: 0, min: 0 },
    skippedCount: { type: Number, default: 0, min: 0 },
    failureCount: { type: Number, default: 0, min: 0 },
    results: {
      type: [bulkItemResultSchema],
      default: [],
    },
    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_, ret) => {
        ret.id = ret._id.toString();
        ret.requestedBy = ret.requestedBy?.toString();
        ret.retryOfJobId = ret.retryOfJobId?.toString() || null;
        delete ret.__v;
        return ret;
      },
    },
  }
);

bulkJobSchema.index({ requestedBy: 1, createdAt: -1 });
bulkJobSchema.index({ status: 1, createdAt: -1 });

export const BulkJob = mongoose.model('BulkJob', bulkJobSchema);
