import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

export interface ICustomRole extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  name: string;
  slug: string;
  description: string;
  permissions: string[];
  allowed_channels?: string[] | null;
  createdBy?: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const CustomRoleSchema = new Schema<ICustomRole>(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
    },
    slug: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    description: {
      type: String,
      default: "",
      maxlength: 200,
    },
    permissions: {
      type: [String],
      default: [],
    },
    allowed_channels: {
      type: [String],
      default: null,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

CustomRoleSchema.index({ organizationId: 1, slug: 1 }, { unique: true });

export const CustomRole: Model<ICustomRole> =
  mongoose.models.CustomRole ||
  mongoose.model<ICustomRole>("CustomRole", CustomRoleSchema);
