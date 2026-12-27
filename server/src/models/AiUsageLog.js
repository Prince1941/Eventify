import mongoose from 'mongoose';

const aiUsageLogSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    dateKey: {
      type: String,
      required: true,
      index: true,
    },
    count: {
      type: Number,
      default: 0,
      min: 0,
    },
    byModule: {
      type: Map,
      of: Number,
      default: {},
    },
    lastModule: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

aiUsageLogSchema.index({ userId: 1, dateKey: 1 }, { unique: true });

export const AiUsageLog = mongoose.model('AiUsageLog', aiUsageLogSchema);
