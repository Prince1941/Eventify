import mongoose from 'mongoose';

const venueSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 140,
    },
    building: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140,
    },
    location: {
      type: String,
      default: '',
      trim: true,
      maxlength: 200,
    },
    capacity: {
      type: Number,
      required: true,
      min: 1,
    },
    equipment: {
      type: [String],
      default: [],
    },
    facilities: {
      type: [String],
      default: [],
    },
    status: {
      type: String,
      enum: ['active', 'inactive', 'maintenance'],
      default: 'active',
      index: true,
    },
    notes: {
      type: String,
      default: '',
      trim: true,
      maxlength: 500,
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
        delete ret.__v;
        return ret;
      },
    },
  }
);

venueSchema.index({ name: 1, building: 1 }, { unique: true });
venueSchema.index({ status: 1, capacity: 1 });

export const Venue = mongoose.model('Venue', venueSchema);
