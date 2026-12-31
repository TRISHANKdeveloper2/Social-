import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import type { IImageItem } from "./Idea";

export type ScheduledPostStatus = "queue" | "draft" | "published" | "failed";

export interface IScheduledPost extends Document {
  _id: Types.ObjectId;
  user_id: Types.ObjectId;
  organization_id?: Types.ObjectId | null;
  workspace_id?: Types.ObjectId | null;
  user_channel_id: Types.ObjectId;
  content: string;
  images: IImageItem[];
  video_url?: string | null;
  scheduled_at: Date;
  status: ScheduledPostStatus;
  published_at?: Date | null;
  published_url?: string | null;
  error_message?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const ImageItemSchema = new Schema<IImageItem>(
  {
    url: { type: String, required: true },
    key: { type: String, required: true },
  },
  { _id: false }
);

const ScheduledPostSchema = new Schema<IScheduledPost>(
  {
    user_id: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    organization_id: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      default: null,
      index: true,
    },
    workspace_id: {
      type: Schema.Types.ObjectId,
      ref: "Workspace",
      default: null,
      index: true,
    },
    user_channel_id: {
      type: Schema.Types.ObjectId,
      ref: "UserChannel",
      required: true,
      index: true,
    },
    content: {
      type: String,
      required: true,
    },
    images: {
      type: [ImageItemSchema],
      default: [],
    },
    video_url: {
      type: String,
      default: null,
    },
    scheduled_at: {
      type: Date,
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ["queue", "draft", "published", "failed"],
      default: "draft",
      index: true,
    },
    published_at: {
      type: Date,
      default: null,
    },
    published_url: {
      type: String,
      default: null,
    },
    error_message: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

ScheduledPostSchema.index({ status: 1, scheduled_at: 1 });
ScheduledPostSchema.index({ user_id: 1, scheduled_at: -1 });

export const ScheduledPost: Model<IScheduledPost> =
  mongoose.models.ScheduledPost ||
  mongoose.model<IScheduledPost>("ScheduledPost", ScheduledPostSchema);
