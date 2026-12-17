"use client";

import { useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Spinner } from "@/components/ui/Spinner";
import { api } from "@/lib/api";
import { describeAdminError, ROLE_LABEL_VI } from "@/lib/admin-ui";
import { EMPTY_DISPLAY, formatDateTime } from "@/lib/format";
import type { AdminUser, Role } from "@/types/api";

const INPUT = "h-10 w-full rounded-md border border-zinc-300 bg-white px-3 text-sm dark:border-zinc-700 dark:bg-zinc-900";
const LABEL = "flex flex-col gap-1 text-sm font-medium";
const TH = "whitespace-nowrap border-b border-zinc-200 px-3 py-2 text-left font-semibold dark:border-zinc-800";
const TD = "border-b border-zinc-100 px-3 py-2 dark:border-zinc-900";
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const MIN_PASSWORD = 8;

/** Kiểm tra trước khi gửi, cùng luật với BE #41; BE vẫn kiểm tra lại. */
function validate(email: string, password: string): string | null {
  if (!EMAIL.test(email.trim())) return "Email không hợp lệ.";
  if (password.length < MIN_PASSWORD) return `Mật khẩu cần ít nhất ${MIN_PASSWORD} ký tự.`;
  return null;
}

/**
 * Admin tạo tài khoản (BE #41): email, mật khẩu ban đầu, vai trò. Tài khoản dùng được ngay,
 * Admin gửi mật khẩu cho thành viên qua kênh riêng. Không hiện lại mật khẩu sau khi tạo.
 */
export function AdminUsersScreen({ initial }: { initial: AdminUser[] }) {
  const [users, setUsers] = useState<AdminUser[]>(initial);
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<Role>("analyst");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (sending) return;
    const problem = validate(email, password);
    setCreated(null);
    setError(problem);
    if (problem) return;
    setSending(true);
    try {
      const cleanedName = displayName.trim();
      const user = await api.createUser({
        email: email.trim(),
        password,
        role,
        ...(cleanedName ? { display_name: cleanedName } : {}),
      });
      setUsers((prev) => [user, ...prev]);
      setCreated(user.email ?? email.trim());
      setDisplayName("");
      setEmail("");
      setPassword("");
      setRole("analyst");
    } catch (err) {
      setError(describeAdminError(err));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <Card className="p-4">
        <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-4" noValidate>
          <h2 className="text-base font-semibold">Tạo tài khoản mới</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className={LABEL}>
              Họ và tên (tùy chọn)
              <input
                type="text"
                autoComplete="off"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Nguyễn Văn A"
                maxLength={80}
                className={INPUT}
              />
            </label>
            <label className={LABEL}>
              Email
              <input
                type="email"
                autoComplete="off"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ten@congty.vn"
                className={INPUT}
                required
              />
            </label>
            <label className={LABEL}>
              Mật khẩu ban đầu
              <input
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={`Ít nhất ${MIN_PASSWORD} ký tự`}
                className={INPUT}
                required
                minLength={MIN_PASSWORD}
              />
            </label>
            <label className={LABEL}>
              Vai trò
              <select value={role} onChange={(e) => setRole(e.target.value as Role)} className={INPUT}>
                <option value="analyst">{ROLE_LABEL_VI.analyst}: hỏi dữ liệu</option>
                <option value="admin">{ROLE_LABEL_VI.admin}: hỏi dữ liệu và quản trị</option>
              </select>
            </label>
          </div>
          <p className="text-xs text-zinc-600 dark:text-zinc-400">
            Tài khoản dùng được ngay. Hãy gửi mật khẩu cho thành viên qua kênh riêng; hệ thống không hiện lại mật khẩu.
          </p>
          {error && (
            <Alert tone="danger" title="Chưa tạo được tài khoản">
              {error}
            </Alert>
          )}
          {created && <Alert tone="success" title={`Đã tạo tài khoản ${created}`} />}
          <div>
            <Button type="submit" disabled={sending}>
              {sending && <Spinner />}
              {sending ? "Đang tạo…" : "Tạo tài khoản"}
            </Button>
          </div>
        </form>
      </Card>

      <section aria-label="Danh sách tài khoản" className="flex flex-col gap-2">
        <h2 className="text-base font-semibold">Danh sách tài khoản ({users.length.toLocaleString("vi-VN")})</h2>
        <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
          <table className="min-w-full border-collapse text-sm">
            <thead className="bg-zinc-50 dark:bg-zinc-900">
              <tr>
                <th scope="col" className={TH}>Họ và tên</th>
                <th scope="col" className={TH}>Email</th>
                <th scope="col" className={TH}>Vai trò</th>
                <th scope="col" className={TH}>Ngày tạo</th>
                <th scope="col" className={TH}>Đăng nhập gần nhất</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id}>
                  <td className={TD}>{user.display_name || EMPTY_DISPLAY}</td>
                  <td className={TD} title={user.id}>{user.email ?? EMPTY_DISPLAY}</td>
                  <td className={TD}>{user.role ? ROLE_LABEL_VI[user.role] : "Chưa có vai trò"}</td>
                  <td className={`${TD} tabular-nums`}>{formatDateTime(user.created_at)}</td>
                  <td className={`${TD} tabular-nums`}>
                    {user.last_sign_in_at ? formatDateTime(user.last_sign_in_at) : "Chưa đăng nhập"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
