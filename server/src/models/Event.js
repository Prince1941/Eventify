import mongoose from 'mongoose';

const DEFAULT_REQUIRED_FIELDS = [
  'name',
  'email',
  'phone',
  'college',
  'department',
  'academicYear',
  'usn',
];

const eventSchema = new mongoose.Schema(
  {
    legacyId: {
      type: String,
      trim: true,
      index: true,
      sparse: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 200,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      minlength: 10,
    },
    category: {
      type: String,
      enum: ['Technical', 'Cultural', 'Workshop', 'Sports', 'Seminar', 'Other'],
      default: 'Technical',
      required: true,
    },
    date: {
      type: String,
      required: true,
      trim: true,
    },
    time: {
      type: String,
      required: true,
      trim: true,
    },
    venue: {
      type: String,
      required: true,
      trim: true,
    },
    organizer: {
      type: String,
      required: true,
      trim: true,
    },
    capacity: {
      type: Number,
      required: true,
      min: 1,
    },
    registeredCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    image: {
      type: String,
      default: '',
      trim: true,
    },
    status: {
      type: String,
      enum: ['Upcoming', 'Open', 'Closed', 'Cancelled', 'Completed', 'Past'],
      default: 'Upcoming',
    },
    timezone: {
      type: String,
      default: 'Asia/Kolkata',
      trim: true,
    },
    reminderOffsetsHours: {
      type: [Number],
      default: [24, 1],
    },
    registrationType: {
      type: String,
      enum: ['individual', 'team', 'both'],
      default: 'individual',
    },
    minTeamSize: {
      type: Number,
      default: 1,
      min: 1,
    },
    maxTeamSize: {
      type: Number,
      default: 1,
      min: 1,
    },
    requireTeamName: {
      type: Boolean,
      default: false,
    },
    requireTeamLeader: {
      type: Boolean,
      default: true,
    },
    registrationDeadline: {
      type: String,
      default: '',
      trim: true,
    },
    requiredFields: {
      type: [String],
      default: DEFAULT_REQUIRED_FIELDS,
    },
    allowMultipleTeams: {
      type: Boolean,
      default: false,
    },
    allowTeamSplit: {
      type: Boolean,
      default: false,
    },
    venueId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Venue',
      default: null,
    },
    registrationInstructions: {
      type: String,
      default: '',
      trim: true,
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

eventSchema.index({ status: 1, date: 1 });
eventSchema.index({ category: 1, date: 1 });

export const Event = mongoose.model('Event', eventSchema);
