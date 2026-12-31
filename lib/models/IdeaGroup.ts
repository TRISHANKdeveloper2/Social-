import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

export interface IIdeaGroup extends Document {
  _id: Types.ObjectId;
  name: string;
  sort_order: number;
  createdAt: Date;
  updatedAt: Date;
}

const IdeaGroupSchema = new Schema<IIdeaGroup>(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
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

export const IdeaGroup: Model<IIdeaGroup> =
  mongoose.models.IdeaGroup ||
  mongoose.model<IIdeaGroup>("IdeaGroup", IdeaGroupSchema);
