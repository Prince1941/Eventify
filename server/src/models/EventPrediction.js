import mongoose from 'mongoose';

const eventPredictionSchema = new mongoose.Schema(
  {
    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
      index: true,
    },
    modelVersion: {
      type: String,
      required: true,
      default: 'statistical-baseline-v1',
    },
    engine: {
      type: String,
      enum: ['statistical', 'statistical+llm'],
      default: 'statistical',
    },
    predictedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
    sufficientData: {
      type: Boolean,
      required: true,
      default: true,
    },
    insufficientDataReason: {
      type: String,
      default: '',
      trim: true,
    },
    expectedRegistrations: {
      type: Number,
      default: null,
      min: 0,
    },
    expectedAttendanceRange: {
      min: { type: Number, default: null, min: 0 },
      max: { type: Number, default: null, min: 0 },
    },
    estimatedUtilizationPercent: {
      type: Number,
      default: null,
      min: 0,
    },
    confidence: {
      type: String,
      enum: ['insufficient_data', 'low', 'medium', 'high'],
      default: 'medium',
    },
    confidenceScore: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    factors: {
      type: [String],
      default: [],
    },
    baselineMetrics: {
      historicalEventsAnalyzed: { type: Number, default: 0 },
      similarCategoryEvents: { type: Number, default: 0 },
      historicalAvgFillRate: { type: Number, default: 0 },
      historicalAvgAttendanceRate: { type: Number, default: 0 },
      dayOfWeek: { type: String, default: '' },
      registrationGrowth7d: { type: Number, default: 0 },
      daysUntilDeadline: { type: Number, default: 0 },
      topDepartments: { type: [String], default: [] },
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_, ret) => {
        ret.id = ret._id.toString();
        if (ret.eventId && typeof ret.eventId === 'object' && ret.eventId._id) {
          ret.event = ret.eventId;
          ret.eventId = ret.eventId._id.toString();
        } else if (ret.eventId) {
          ret.eventId = ret.eventId.toString();
        }
        delete ret.__v;
        return ret;
      },
    },
  }
);

eventPredictionSchema.index({ eventId: 1, predictedAt: -1 });

export const EventPrediction = mongoose.model(
  'EventPrediction',
  eventPredictionSchema
);
