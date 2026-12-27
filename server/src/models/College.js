import mongoose from 'mongoose';

const collegeSchema = new mongoose.Schema(
  {
    collegeCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    aisheCode: {
      type: String,
      default: '',
      trim: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 260,
    },
    normalizedName: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    state: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    normalizedState: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    city: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    normalizedCity: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    category: {
      type: String,
      default: 'colleges',
      trim: true,
    },
    institutionType: {
      type: String,
      default: '',
      trim: true,
    },
    management: {
      type: String,
      default: '',
      trim: true,
    },
    website: {
      type: String,
      default: '',
      trim: true,
    },
    source: {
      type: String,
      required: true,
      default: 'AISHE Directory',
      trim: true,
    },
    datasetVersion: {
      type: String,
      default: '',
      trim: true,
    },
    lastImportedAt: {
      type: Date,
      default: Date.now,
    },
    verificationStatus: {
      type: String,
      enum: ['verified', 'inactive'],
      default: 'verified',
      index: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    verifiedAt: {
      type: Date,
      default: null,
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

collegeSchema.index(
  { normalizedName: 1, normalizedState: 1, normalizedCity: 1 },
  { unique: true }
);
collegeSchema.index({
  isActive: 1,
  normalizedState: 1,
  normalizedCity: 1,
  normalizedName: 1,
});
collegeSchema.index({ isActive: 1, state: 1, city: 1 });

export const College = mongoose.model('College', collegeSchema);
