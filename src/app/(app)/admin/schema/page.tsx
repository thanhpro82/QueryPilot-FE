"use client";

import { AdminPage } from "@/components/admin/AdminPage";
import { AdminSchemaScreen } from "@/components/admin/AdminSchemaScreen";
import { api } from "@/lib/api";

const loadSchema = () => api.getAdminSchema();

export default function AdminSchemaPage() {
  return (
    <AdminPage
      title="Quản lý Schema"
      description="Tên và mô tả tiếng Việt giúp Agent hiểu dữ liệu. Thay đổi áp dụng cho lượt hỏi tiếp theo."
      load={loadSchema}
    >
      {(list) => <AdminSchemaScreen initial={list} />}
    </AdminPage>
  );
}
