"use client";

import { AdminLogsScreen } from "@/components/admin/AdminLogsScreen";
import { AdminPage } from "@/components/admin/AdminPage";
import { api } from "@/lib/api";

/** Trang đầu: gọi GET /logs không có cursor (tối đa 50 dòng, mới nhất trước). */
const loadFirstPage = () => api.getLogs();

export default function AdminLogsPage() {
  return (
    <AdminPage
      title="Nhật ký truy vấn"
      description="Mọi lượt hỏi, kể cả bị chặn, bị hủy hoặc lỗi. Câu hỏi và SQL đã được lọc thông tin nhạy cảm."
      load={loadFirstPage}
    >
      {(firstPage) => <AdminLogsScreen firstPage={firstPage} />}
    </AdminPage>
  );
}
