import mongoose from 'mongoose';

const attachmentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    url: { type: String, required: true, trim: true },
    type: { type: String, default: 'link', trim: true },
  },
  { _id: false }
);

const readEntrySchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    readAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const announcementSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 180,
    },
    content: {
      type: String,
      required: true,
      trim: true,
      minlength: 5,
      maxlength: 3000,
    },
    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      default: null,
      index: true,
    },
    targetAudience: {
      type: String,
      enum: ['all_students', 'registered_only', 'approved_only'],
      default: 'all_students',
    },
    targetDepartments: {
      type: [String],
      default: [],
    },
    targetYears: {
      type: [String],
      default: [],
    },
    imageUrl: {
      type: String,
      default: '',
      trim: true,
    },
    attachments: {
      type: [attachmentSchema],
      default: [],
    },
    status: {
      type: String,
      enum: ['draft', 'scheduled', 'published', 'archived'],
      default: 'published',
      index: true,
    },
    scheduledFor: {
      type: Date,
      default: null,
      index: true,
    },
    publishedAt: {
      type: Date,
      default: null,
      index: true,
    },
    isPinned: {
      type: Boolean,
      default: false,
      index: true,
    },
    isImportant: {
      type: Boolean,
      default: true,
    },
    readBy: {
      type: [readEntrySchema],
      default: [],
    },
    notificationsDispatchedAt: {
      type: Date,
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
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

announcementSchema.index({ status: 1, isPinned: -1, publishedAt: -1 });
announcementSchema.index({ eventId: 1, status: 1 });

export const Announcement = mongoose.model('Announcement', announcementSchema);
