import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { UserRole } from '@sost/shared';

export type UserDocument = HydratedDocument<User>;

@Schema({ timestamps: true, collection: 'users' })
export class User {
  @Prop({ type: String, required: true, unique: true, trim: true, lowercase: true })
  username!: string;

  @Prop({ type: String, required: true })
  passwordHash!: string;

  /** Optional for legacy/seed users; unique when present (sparse index). */
  @Prop({ type: String, trim: true, lowercase: true, unique: true, sparse: true })
  email?: string;

  @Prop({ type: String, enum: UserRole, required: true, default: UserRole.Viewer })
  role!: UserRole;

  @Prop({ type: String, trim: true })
  name?: string;

  /** SHA-256 hex of the 6-digit reset code — never expose via toPublic. */
  @Prop({ type: String })
  passwordResetCodeHash?: string;

  @Prop({ type: Date })
  passwordResetExpiresAt?: Date;

  @Prop({ type: Number })
  passwordResetAttempts?: number;

  @Prop({ type: Date })
  passwordResetSentAt?: Date;
}

export const UserSchema = SchemaFactory.createForClass(User);
UserSchema.index({ role: 1, createdAt: -1 });
