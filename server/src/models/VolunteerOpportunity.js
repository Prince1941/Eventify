import mongoose from 'mongoose';

const shiftSchema = new mongoose.Schema(
  {
    shiftName: { type: String, required: true, trim: true },
    date: { type: String, required: true, trim: true },
    startTime: { type: String, required: true, trim: true },
    endTime: { type: String, required: true, trim: true },
    capacity: { type: Number, default: 5, min: 1 },
  },
  { _id: false }
);

const volunteerOpportunitySchema = new mongoose.Schema(
  {
    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 180,
    },
    roleName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: 1200,
    },
    responsibilities: {
      type: [String],
      default: [],
    },
    requiredSkills: {
      type: [String],
      default: [],
    },
    positionsTotal: {
      type: Number,
      required: true,
      min: 1,
    },
    shifts: {
      type: [shiftSchema],
      default: [],
    },
    applicationDeadline: {
      type: String,
      default: '',
      trim: true,
    },
    status: {
      type: String,
      enum: ['open', 'closed', 'cancelled'],
      default: 'open',
      index: true,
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

volunteerOpportunitySchema.index({ eventId: 1, status: 1 });

export const VolunteerOpportunity = mongoose.model(
  'VolunteerOpportunity',
  volunteerOpportunitySchema
);
