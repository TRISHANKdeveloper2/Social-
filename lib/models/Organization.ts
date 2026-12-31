import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import type { PlanType, UserStatus } from "@/lib/auth/constants";

export interface IOrganization extends Document {
  _id: Types.ObjectId;
  name: string;
  slug: string;
  ownerId: Types.ObjectId;
  plan: PlanType;
  status: UserStatus;
  maxUsers: number;
  maxChannels: number;
  maxScheduledPosts: number;
  allowed_channels?: string[] | null;
  createdAt: Date;
  updatedAt: Date;
}

const OrganizationSchema = new Schema<IOrganization>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    plan: {
      type: String,
      enum: ["free", "pro", "premium"],
      default: "free",
    },
    status: {
      type: String,
      enum: ["active", "suspended"],
      default: "active",
      index: true,
    },
    maxUsers: {
      type: Number,
      default: 1,
    },
    maxChannels: {
      type: Number,
      default: 2,
    },
    maxScheduledPosts: {
      type: Number,
      default: 4,
    },
    allowed_channels: {
      type: [String],
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

export const Organization: Model<IOrganization> =
  mongoose.models.Organization ||
  mongoose.model<IOrganization>("Organization", OrganizationSchema);
