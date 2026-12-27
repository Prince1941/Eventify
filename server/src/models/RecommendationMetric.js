import mongoose from 'mongoose';

const recommendationMetricSchema = new mongoose.Schema(
  {
    category: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    impressions: {
      type: Number,
      default: 0,
    },
    clicks: {
      type: Number,
      default: 0,
    },
    wishlistSaves: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

export const RecommendationMetric = mongoose.model(
  'RecommendationMetric',
  recommendationMetricSchema
);
