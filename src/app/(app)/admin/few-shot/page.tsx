"use client";

import { AdminFewShotScreen } from "@/components/admin/AdminFewShotScreen";
import { AdminPage } from "@/components/admin/AdminPage";
import { api } from "@/lib/api";

/** GET /admin/few-shot?status=pending (BE #60, FE #16). */
const loadPending = () => api.listFewShot("pending");

export default function AdminFewShotPage() {
  return (
    <AdminPage
      title="Duyệt mẫu AI"
      description="Câu trả lời được người dùng bấm 👍 chỉ là mẫu chờ duyệt. AI chỉ học từ mẫu bạn đã duyệt; tắt mẫu bất kỳ lúc nào nếu thấy gây sai kết quả."
      load={loadPending}
    >
      {(page) => <AdminFewShotScreen initial={page} />}
    </AdminPage>
  );
}
