import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

export interface IPendingOrgOption {
  id: string;
  name: string;
  vanityName?: string | null;
  logoUrl?: string | null;
  profileUrl?: string | null;
}

export interface IPendingOAuthConnection extends Document {
  _id: Types.ObjectId;
  user_id: Types.ObjectId;
  workspace_id: Types.ObjectId;
  channel_type_id: Types.ObjectId;
  channel_type: string;
  access_token: string;
  refresh_token?: string | null;
  token_expires_at?: Date | null;
  personal_account: {
    providerAccountId: string | null;
    handle: string | null;
    name: string | null;
    profileImage: string | null;
  };
  organizations: IPendingOrgOption[];
  expiresAt: Date;
  createdAt: Date;
}

const PendingOAuthConnectionSchema = new Schema<IPendingOAuthConnection>(
  {
    user_id: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    workspace_id: {
      type: Schema.Types.ObjectId,
      ref: "Workspace",
      required: true,
    },
    channel_type_id: {
      type: Schema.Types.ObjectId,
      ref: "ChannelType",
      required: true,
    },
    channel_type: {
      type: String,
      required: true,
    },
    access_token: {
      type: String,
      required: true,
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
    personal_account: {
      providerAccountId: { type: String, default: null },
      handle: { type: String, default: null },
      name: { type: String, default: null },
      profileImage: { type: String, default: null },
    },
    organizations: [
      {
        id: { type: String, required: true },
        name: { type: String, required: true },
        vanityName: { type: String, default: null },
        logoUrl: { type: String, default: null },
        profileUrl: { type: String, default: null },
      },
    ],
    expiresAt: {
      type: Date,
      required: true,
      default: () => new Date(Date.now() + 10 * 60 * 1000),
      index: { expires: 0 },
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

export const PendingOAuthConnection: Model<IPendingOAuthConnection> =
  mongoose.models.PendingOAuthConnection ||
  mongoose.model<IPendingOAuthConnection>(
    "PendingOAuthConnection",
    PendingOAuthConnectionSchema
  );
