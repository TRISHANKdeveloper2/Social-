import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

export type AIProviderSetting = "auto" | "gemini" | "openai";

export interface ISystemSetting extends Document {
  _id: Types.ObjectId;
  key: string;
  app_url?: string | null;
  enable_demo_channels: boolean;
  ai_provider: AIProviderSetting;
  gemini_api_key?: string | null;
  openai_api_key?: string | null;
  openai_model?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const SystemSettingSchema = new Schema<ISystemSetting>(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      default: "global",
    },
    app_url: {
      type: String,
      default: null,
    },
    enable_demo_channels: {
      type: Boolean,
      default: false,
    },
    ai_provider: {
      type: String,
      enum: ["auto", "gemini", "openai"],
      default: "auto",
    },
    gemini_api_key: {
      type: String,
      default: null,
      select: false,
    },
    openai_api_key: {
      type: String,
      default: null,
      select: false,
    },
    openai_model: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

export const SystemSetting: Model<ISystemSetting> =
  mongoose.models.SystemSetting ||
  mongoose.model<ISystemSetting>("SystemSetting", SystemSettingSchema);
