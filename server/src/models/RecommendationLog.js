import mongoose from 'mongoose';

const recommendationItemSchema = new mongoose.Schema(
  {
    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
    },
    score: { type: Number, required: true },
    reason: { type: String, required: true, trim: true },
    matchedSignals: { type: [String], default: [] },
  },
  { _id: false }
);

const recommendationLogSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    profileSignature: {
      type: String,
      required: true,
      index: true,
    },
    engine: {
      type: String,
      enum: ['llm', 'rule_based'],
      default: 'rule_based',
    },
    items: {
      type: [recommendationItemSchema],
      default: [],
    },
    expiresAt: {
      type: Date,
      required: true,
      index: true,
    },
  },
  { timestamps: true }
);

recommendationLogSchema.index({ userId: 1, profileSignature: 1 });

export const RecommendationLog = mongoose.model(
  'RecommendationLog',
  recommendationLogSchema
);
