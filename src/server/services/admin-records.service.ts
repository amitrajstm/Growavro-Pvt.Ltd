import { ApiError } from "@/server/http/errors";
import { DeliveryModel } from "@/server/models/Delivery";
import { ProjectModel } from "@/server/models/Project";
import { ServiceModel } from "@/server/models/Service";
import { deliveryRecord, projectRecord, serviceRecord } from "@/server/serializers/admin-records";

export interface ListOptions {
  page?: number;
  pageSize?: number;
  search?: string;
  published?: boolean;
}

function paging(options: ListOptions) {
  const page = Math.max(1, options.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, options.pageSize ?? 50));
  return { page, pageSize, skip: (page - 1) * pageSize };
}

function searchFilter(search?: string) {
  return search ? { $text: { $search: search } } : {};
}

export async function listServices(options: ListOptions = {}) {
  const { page, pageSize, skip } = paging(options);
  const filter = {
    ...searchFilter(options.search),
    ...(options.published !== undefined ? { published: options.published } : {}),
  };
  const [rows, total] = await Promise.all([
    ServiceModel.find(filter).sort({ displayOrder: 1, updatedAt: -1 }).skip(skip).limit(pageSize),
    ServiceModel.countDocuments(filter),
  ]);
  return { rows: rows.map(serviceRecord), page, pageSize, total };
}

export async function getService(id: string) {
  const doc = await ServiceModel.findById(id);
  if (!doc) throw new ApiError(404, "NOT_FOUND", "Service not found.");
  return serviceRecord(doc);
}

export async function createService(input: Record<string, unknown>, userId: string) {
  const doc = await ServiceModel.create({ ...input, createdBy: userId, updatedBy: userId });
  return serviceRecord(doc);
}

export async function updateService(id: string, input: Record<string, unknown>, userId: string) {
  const doc = await ServiceModel.findByIdAndUpdate(
    id,
    { ...input, updatedBy: userId },
    { returnDocument: "after", runValidators: true },
  );
  if (!doc) throw new ApiError(404, "NOT_FOUND", "Service not found.");
  return serviceRecord(doc);
}

export async function deleteService(id: string) {
  await ServiceModel.findByIdAndDelete(id);
}

export async function duplicateService(id: string, userId: string) {
  const doc = await ServiceModel.findById(id);
  if (!doc) throw new ApiError(404, "NOT_FOUND", "Service not found.");
  const { _id, ...copy } = doc.toObject();
  return createService(
    {
      ...copy,
      title: `${doc.title} (Copy)`,
      slug: `${doc.slug}-copy-${Date.now().toString(36).slice(-4)}`,
      published: false,
      featured: false,
    },
    userId,
  );
}

export async function bulkServices(
  ids: string[],
  patch?: Record<string, unknown>,
  remove?: boolean,
) {
  if (remove) {
    await ServiceModel.deleteMany({ _id: { $in: ids } });
    return;
  }
  await ServiceModel.updateMany(
    { _id: { $in: ids } },
    { $set: patch ?? {} },
    { runValidators: true },
  );
}

export async function listProjects(options: ListOptions = {}) {
  const { page, pageSize, skip } = paging(options);
  const filter = {
    ...searchFilter(options.search),
    ...(options.published !== undefined ? { published: options.published } : {}),
  };
  const [rows, total] = await Promise.all([
    ProjectModel.find(filter).sort({ updatedAt: -1 }).skip(skip).limit(pageSize),
    ProjectModel.countDocuments(filter),
  ]);
  return { rows: rows.map(projectRecord), page, pageSize, total };
}

export async function getProject(id: string) {
  const doc = await ProjectModel.findById(id);
  if (!doc) throw new ApiError(404, "NOT_FOUND", "Project not found.");
  return projectRecord(doc);
}

export async function createProject(input: Record<string, unknown>, userId: string) {
  const doc = await ProjectModel.create({ ...input, createdBy: userId, updatedBy: userId });
  await DeliveryModel.updateOne(
    { projectId: doc._id },
    {
      $setOnInsert: {
        projectId: doc._id,
        overallProgress: doc.progress,
        revisionRequests: [],
        milestones: [],
        files: [],
      },
    },
    { upsert: true },
  );
  return projectRecord(doc);
}

export async function updateProject(id: string, input: Record<string, unknown>, userId: string) {
  const doc = await ProjectModel.findByIdAndUpdate(
    id,
    { ...input, updatedBy: userId },
    { returnDocument: "after", runValidators: true },
  );
  if (!doc) throw new ApiError(404, "NOT_FOUND", "Project not found.");
  return projectRecord(doc);
}

export async function deleteProject(id: string) {
  await ProjectModel.findByIdAndDelete(id);
  await DeliveryModel.deleteOne({ projectId: id });
}

export async function duplicateProject(id: string, userId: string) {
  const doc = await ProjectModel.findById(id);
  if (!doc) throw new ApiError(404, "NOT_FOUND", "Project not found.");
  const { _id, ...copy } = doc.toObject();
  return createProject(
    {
      ...copy,
      title: `${doc.title} (Copy)`,
      slug: `${doc.slug}-copy-${Date.now().toString(36).slice(-4)}`,
      published: false,
    },
    userId,
  );
}

export async function bulkProjects(
  ids: string[],
  patch?: Record<string, unknown>,
  remove?: boolean,
) {
  if (remove) {
    await ProjectModel.deleteMany({ _id: { $in: ids } });
    await DeliveryModel.deleteMany({ projectId: { $in: ids } });
    return;
  }
  await ProjectModel.updateMany(
    { _id: { $in: ids } },
    { $set: patch ?? {} },
    { runValidators: true },
  );
}

export async function listDeliveries(options: ListOptions = {}) {
  const { page, pageSize, skip } = paging(options);
  const [rows, total] = await Promise.all([
    DeliveryModel.find({}).sort({ updatedAt: -1 }).skip(skip).limit(pageSize),
    DeliveryModel.countDocuments({}),
  ]);
  return { rows: rows.map(deliveryRecord), page, pageSize, total };
}

export async function getDelivery(projectId: string) {
  const doc = await DeliveryModel.findOne({ projectId });
  if (!doc) throw new ApiError(404, "NOT_FOUND", "Delivery record not found.");
  return deliveryRecord(doc);
}

export async function updateDelivery(
  projectId: string,
  input: Record<string, unknown>,
  userId: string,
) {
  const doc = await DeliveryModel.findOneAndUpdate(
    { projectId },
    { ...input, projectId, updatedBy: userId },
    { returnDocument: "after", upsert: true, runValidators: true },
  );
  return deliveryRecord(doc);
}
