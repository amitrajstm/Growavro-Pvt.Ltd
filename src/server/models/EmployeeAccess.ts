import mongoose, { type InferSchemaType, type Model, type Types } from "mongoose";
import {
  EMPLOYEE_DEPARTMENTS,
  PERMISSION_ACTIONS,
  PERMISSION_MODULES,
} from "@/lib/employee-permissions";

const { Schema, model, models } = mongoose;

const employeePermissionSchema = new Schema(
  {
    module: { type: String, enum: PERMISSION_MODULES, required: true },
    actions: { type: [String], enum: PERMISSION_ACTIONS, default: [] },
  },
  { _id: false },
);

const employeeAccessSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    department: { type: String, enum: EMPLOYEE_DEPARTMENTS, default: "other" },
    permissions: { type: [employeePermissionSchema], default: [] },
    active: { type: Boolean, default: true, index: true },
    suspendedAt: { type: Date },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true },
);

employeeAccessSchema.index({ userId: 1, active: 1 });
employeeAccessSchema.index({ department: 1, active: 1 });

export type EmployeeAccessDocument = InferSchemaType<typeof employeeAccessSchema> & {
  _id: Types.ObjectId;
};

export const EmployeeAccessModel =
  (models.EmployeeAccess as Model<EmployeeAccessDocument> | undefined) ??
  model<EmployeeAccessDocument>("EmployeeAccess", employeeAccessSchema);
