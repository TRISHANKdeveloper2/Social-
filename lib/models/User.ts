import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import type { PlanType, UserRole, UserStatus } from "@/lib/auth/constants";

export interface IUser extends Document {
  _id: Types.ObjectId;
  name: string;
  username?: string | null;
  email: string;
  passwordHash: string;
  role: UserRole;
  plan: PlanType;
  status: UserStatus;
  avatarUrl?: string | null;
  organizationId?: Types.ObjectId | null;
  customRoleId?: Types.ObjectId | null;
  activeWorkspaceId?: Types.ObjectId | null;
  maxWorkspaces?: number;
  allowed_channels?: string[] | null;
  lastLoginAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    username: {
      type: String,
      unique: true,
      sparse: true,
      lowercase: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      enum: ["super_admin", "admin", "user"],
      default: "user",
      index: true,
    },
    plan: {
      type: String,
      enum: ["free", "pro", "premium"],
      default: "free",
      index: true,
    },
    status: {
      type: String,
      enum: ["active", "suspended"],
      default: "active",
      index: true,
    },
    avatarUrl: {
      type: String,
      default: null,
    },
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      default: null,
      index: true,
    },
    customRoleId: {
      type: Schema.Types.ObjectId,
      ref: "CustomRole",
      default: null,
      index: true,
    },
    activeWorkspaceId: {
      type: Schema.Types.ObjectId,
      ref: "Workspace",
      default: null,
    },
    maxWorkspaces: {
      type: Number,
      default: 1,
    },
    allowed_channels: {
      type: [String],
      default: null,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

export const User: Model<IUser> =
  mongoose.models.User || mongoose.model<IUser>("User", UserSchema);
