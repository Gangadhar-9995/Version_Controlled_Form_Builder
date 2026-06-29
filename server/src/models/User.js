import mongoose from 'mongoose';
import { ROLES } from '../constants/index.js';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: Object.values(ROLES), default: ROLES.RESPONDENT, index: true },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

userSchema.set('toJSON', {
  transform(_doc, value) {
    delete value.passwordHash;
    delete value.__v;
    return value;
  },
});

export const User = mongoose.model('User', userSchema);
