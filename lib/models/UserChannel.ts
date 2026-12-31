import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

export type ChannelAccountType = "personal" | "organization";

export interface IUserChannel extends Document {
  _id: Types.ObjectId;
  user_id: Types.ObjectId;
  organization_id?: Types.ObjectId | null;
  workspace_id?: Types.ObjectId | null;
  channel_type_id: Types.ObjectId;
  provider_account_id?: string | null;
  account_type?: ChannelAccountType | null;
  account_name?: string | null;
  handle?: string | null;
  profile_image?: string | null;
  profile_url?: string | null;
  access_token?: string | null;
  refresh_token?: string | null;
  token_expires_at?: Date | null;
  is_connected: boolean;
  is_active: boolean;
  is_demo?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const UserChannelSchema = new Schema<IUserChannel>(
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
    channel_type_id: {
      type: Schema.Types.ObjectId,
      ref: "ChannelType",
      required: true,
      index: true,
    },
    provider_account_id: {
      type: String,
      default: null,
    },
    account_type: {
      type: String,
      enum: ["personal", "organization"],
      default: "personal",
    },
    account_name: {
      type: String,
      default: null,
    },
    handle: {
      type: String,
      default: null,
    },
    profile_image: {
      type: String,
      default: null,
    },
    profile_url: {
      type: String,
      default: null,
    },
    access_token: {
      type: String,
      default: null,
      select: false,
    },
    refresh_token: {
      type: String,
      default: null,
      select: false,
    },
    token_expires_at: {
      type: Date,
      default: null,
    },
    is_connected: {
      type: Boolean,
      default: false,
    },
    is_active: {
      type: Boolean,
      default: true,
    },
    is_demo: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

UserChannelSchema.index(
  { user_id: 1, workspace_id: 1, channel_type_id: 1 },
  { unique: true }
);

export const UserChannel: Model<IUserChannel> =
  mongoose.models.UserChannel ||
  mongoose.model<IUserChannel>("UserChannel", UserChannelSchema);
