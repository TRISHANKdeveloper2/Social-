import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

export interface IChannelType extends Document {
  _id: Types.ObjectId;
  type: string;
  name: string;
  color: string;
  character_limit: number;
  is_enabled: boolean;
  oauth_client_id?: string | null;
  oauth_client_secret?: string | null;
  oauth_auth_url?: string | null;
  oauth_token_url?: string | null;
  oauth_profile_url?: string | null;
  oauth_scopes?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const ChannelTypeSchema = new Schema<IChannelType>(
  {
    type: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    color: {
      type: String,
      required: true,
      default: "#000000",
    },
    character_limit: {
      type: Number,
      required: true,
      default: 2200,
    },
    is_enabled: {
      type: Boolean,
      default: true,
    },
    oauth_client_id: {
      type: String,
      default: null,
      select: false,
    },
    oauth_client_secret: {
      type: String,
      default: null,
      select: false,
    },
    oauth_auth_url: {
      type: String,
      default: null,
    },
    oauth_token_url: {
      type: String,
      default: null,
    },
    oauth_profile_url: {
      type: String,
      default: null,
    },
    oauth_scopes: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

export const ChannelType: Model<IChannelType> =
  mongoose.models.ChannelType ||
  mongoose.model<IChannelType>("ChannelType", ChannelTypeSchema);
