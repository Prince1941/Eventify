import mongoose from 'mongoose';

const bookingHistorySchema = new mongoose.Schema(
  {
    action: { type: String, required: true, trim: true },
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    actorName: { type: String, default: '', trim: true },
    note: { type: String, default: '', trim: true },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const venueBookingSchema = new mongoose.Schema(
  {
    bookingCode: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    venueId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Venue',
      required: true,
      index: true,
    },
    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      default: null,
      index: true,
    },
    eventTitle: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    requestedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    requestedByName: {
      type: String,
      default: '',
      trim: true,
    },
    date: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    startTime: {
      type: String,
      required: true,
      trim: true,
    },
    endTime: {
      type: String,
      required: true,
      trim: true,
    },
    startMinutes: {
      type: Number,
      required: true,
      min: 0,
      max: 1440,
    },
    endMinutes: {
      type: Number,
      required: true,
      min: 0,
      max: 1440,
    },
    setupBufferMinutes: {
      type: Number,
      default: 30,
      min: 0,
      max: 240,
    },
    cleanupBufferMinutes: {
      type: Number,
      default: 30,
      min: 0,
      max: 240,
    },
    effectiveStartMinutes: {
      type: Number,
      required: true,
      min: 0,
      max: 1440,
    },
    effectiveEndMinutes: {
      type: Number,
      required: true,
      min: 0,
      max: 1440,
    },
    expectedParticipants: {
      type: Number,
      required: true,
      min: 1,
    },
    purpose: {
      type: String,
      default: '',
      trim: true,
      maxlength: 500,
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'cancelled', 'completed'],
      default: 'pending',
      index: true,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    reviewNote: {
      type: String,
      default: '',
      trim: true,
    },
    history: {
      type: [bookingHistorySchema],
      default: [],
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_, ret) => {
        ret.id = ret._id.toString();
        if (ret.venueId && typeof ret.venueId === 'object' && ret.venueId._id) {
          ret.venue = ret.venueId;
          ret.venueId = ret.venueId._id.toString();
        } else if (ret.venueId) {
          ret.venueId = ret.venueId.toString();
        }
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

venueBookingSchema.index({ venueId: 1, date: 1, status: 1 });
venueBookingSchema.index({ date: 1, effectiveStartMinutes: 1, effectiveEndMinutes: 1 });

export const VenueBooking = mongoose.model('VenueBooking', venueBookingSchema);
