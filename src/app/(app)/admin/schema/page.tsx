"use client";

import { AdminPlaceholder } from "@/components/admin/AdminPlaceholder";
import { api } from "@/lib/api";

const loadSchema = async () => {
  const list = await api.getAdminSchema();
  return `GET /admin/schema trả ${list.items.length} cột.`;
};

export default function AdminSchemaPage() {
  return <AdminPlaceholder title="Quản lý Schema" load={loadSchema} />;
}
