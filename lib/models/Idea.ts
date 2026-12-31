import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

export interface IImageItem {
  url: string;
  key: string;
}

export interface IIdea extends Document {
  _id: Types.ObjectId;
  user_id: Types.ObjectId;
  organization_id?: Types.ObjectId | null;
  workspace_id?: Types.ObjectId | null;
  group_id: Types.ObjectId;
  title: string;
  description: string;
  images: IImageItem[];
  sort_order: number;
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

const IdeaSchema = new Schema<IIdea>(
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
    group_id: {
      type: Schema.Types.ObjectId,
      ref: "IdeaGroup",
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      default: "",
    },
    images: {
      type: [ImageItemSchema],
      default: [],
    },
    sort_order: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

IdeaSchema.index({ user_id: 1, group_id: 1, sort_order: 1 });

export const Idea: Model<IIdea> =
  mongoose.models.Idea || mongoose.model<IIdea>("Idea", IdeaSchema);
