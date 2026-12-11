"use client";

import { AdminPage } from "@/components/admin/AdminPage";
import { AdminUsersScreen } from "@/components/admin/AdminUsersScreen";
import { api } from "@/lib/api";

/** GET /admin/users (BE #41). */
const loadUsers = () => api.listUsers();

export default function AdminUsersPage() {
  return (
    <AdminPage
      title="Tài khoản"
      description="Tạo tài khoản đăng nhập cho thành viên và chọn vai trò Analyst hoặc Admin."
      load={loadUsers}
    >
      {(list) => <AdminUsersScreen initial={list.items} />}
    </AdminPage>
  );
}
