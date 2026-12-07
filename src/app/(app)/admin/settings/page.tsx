"use client";

import { AdminPage } from "@/components/admin/AdminPage";
import { SettingsForm } from "@/components/admin/SettingsForm";
import { api } from "@/lib/api";

/** GET /admin/settings. Mock mặc định 52428800 / 209715200 / 3 (O-03); TODO(KT-06): api_spec còn ghi 10, Vũ đồng bộ. */
const loadSettings = () => api.getAdminSettings();

export default function AdminSettingsPage() {
  return (
    <AdminPage
      title="Cấu hình ngưỡng"
      description="Ngưỡng duyệt, trần dung lượng quét và ngưỡng sắp hết hàng. Cấu hình mới áp dụng cho lượt hỏi kế tiếp."
      load={loadSettings}
    >
      {(settings) => <SettingsForm initial={settings} />}
    </AdminPage>
  );
}
