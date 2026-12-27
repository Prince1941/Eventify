import mongoose from 'mongoose';

const checkedInMemberSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    usn: { type: String, default: '', uppercase: true, trim: true },
    checkedInAt: { type: Date, default: Date.now },
    checkedInBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { _id: false }
);

const eventPassSchema = new mongoose.Schema(
  {
    passCode: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    registrationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Registration',
      required: true,
      unique: true,
      index: true,
    },
    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
      index: true,
    },
    submittedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    // Cryptographic SHA-256 hex digest of the opaque pass token (raw token never stored plaintext)
    tokenHash: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    // AES-256-GCM encrypted token so authorized student owners can render their pass QR
    encryptedToken: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ['active', 'used', 'revoked'],
      default: 'active',
      index: true,
    },
    checkedInMembers: {
      type: [checkedInMemberSchema],
      default: [],
    },
    issuedAt: {
      type: Date,
      default: Date.now,
    },
    issuedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    usedAt: {
      type: Date,
      default: null,
    },
    revokedAt: {
      type: Date,
      default: null,
    },
    revokedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    revokedReason: {
      type: String,
      default: '',
      trim: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_, ret) => {
        ret.id = ret._id.toString();
        delete ret.tokenHash;
        delete ret.encryptedToken;
        delete ret.__v;
        return ret;
      },
    },
  }
);

export const EventPass = mongoose.model('EventPass', eventPassSchema);
