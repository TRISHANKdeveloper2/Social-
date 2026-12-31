import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

export interface IChannelType extends Document {
  _id: Types.ObjectId;
  type: string;
  name: string;
  color: string;
  character_limit: number;
  is_enabled: boolean;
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
  },
  {
    timestamps: true,
  }
);

export const ChannelType: Model<IChannelType> =
  mongoose.models.ChannelType ||
  mongoose.model<IChannelType>("ChannelType", ChannelTypeSchema);
