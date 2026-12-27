import mongoose from 'mongoose';

const auditLogSchema = new mongoose.Schema(
  {
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    actorRole: {
      type: String,
      enum: ['student', 'admin', 'organizer', 'system', 'anonymous'],
      default: 'system',
      index: true,
    },
    actorName: {
      type: String,
      default: '',
      trim: true,
    },
    actorEmail: {
      type: String,
      default: '',
      trim: true,
    },
    actionType: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    targetType: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    targetId: {
      type: String,
      default: '',
      trim: true,
      index: true,
    },
    outcome: {
      type: String,
      enum: ['success', 'failure', 'partial', 'denied'],
      default: 'success',
      index: true,
    },
    reason: {
      type: String,
      default: '',
      trim: true,
      maxlength: 500,
    },
    changes: {
      before: { type: mongoose.Schema.Types.Mixed, default: null },
      after: { type: mongoose.Schema.Types.Mixed, default: null },
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    timestamp: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  {
    timestamps: false,
    toJSON: {
      transform: (_, ret) => {
        ret.id = ret._id.toString();
        ret.actorId = ret.actorId ? ret.actorId.toString() : null;
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Append-only integrity: reject updates or deletes on audit trail
function blockAuditMutation() {
  throw new Error('Audit logs are immutable and cannot be modified or deleted.');
}

for (const hook of [
  'updateOne',
  'updateMany',
  'findOneAndUpdate',
  'replaceOne',
  'deleteOne',
  'deleteMany',
  'findOneAndDelete',
  'findOneAndRemove',
]) {
  auditLogSchema.pre(hook, blockAuditMutation);
}

auditLogSchema.index({ timestamp: -1 });
auditLogSchema.index({ actionType: 1, timestamp: -1 });
auditLogSchema.index({ targetType: 1, targetId: 1, timestamp: -1 });
auditLogSchema.index({ actorId: 1, timestamp: -1 });

export const AuditLog = mongoose.model('AuditLog', auditLogSchema);
