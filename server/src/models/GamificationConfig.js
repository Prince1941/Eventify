import mongoose from 'mongoose';

const gamificationConfigSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: 'default',
      unique: true,
    },
    attendancePoints: {
      type: Number,
      default: 10,
      min: 0,
      max: 1000,
    },
    volunteerPoints: {
      type: Number,
      default: 20,
      min: 0,
      max: 1000,
    },
    competitionWinnerPoints: {
      type: Number,
      default: 50,
      min: 0,
      max: 2000,
    },
    challengePoints: {
      type: Number,
      default: 30,
      min: 0,
      max: 2000,
    },
    currentSemester: {
      type: String,
      default: '2026-S2',
      trim: true,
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

export const GamificationConfig = mongoose.model(
  'GamificationConfig',
  gamificationConfigSchema
);
