import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { LogItem } from "@/types/api";
import { AdminLogsScreen } from "./AdminLogsScreen";

const mocks = vi.hoisted(() => ({ getLogs: vi.fn(), listUsers: vi.fn() }));
vi.mock("@/lib/api", () => ({ api: mocks, isApiError: () => false }));

const row = (n: number): LogItem => ({
  query_id: `q${n}`, conversation_id: "c1", user_id: "u1",
  user_email: null, role: "analyst", question: `Câu hỏi ${n}`, sql: null,
  version: null, estimated_bytes: null, processed_bytes: null,
  status: "clarification", approved_by: null, approved_by_email: null,
  job_id: null, error_code: null, created_at: "2026-12-16T00:00:00Z",
});
const page = (n: number, cursor: string | null = null) => ({ items: [row(n)], next_cursor: cursor });
const button = (name: string) => screen.getByRole<HTMLButtonElement>("button", { name });

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

it("navigates with cursors, retries errors and resets the pages after applying filters", async () => {
  mocks.listUsers.mockResolvedValue({ items: [] });
  mocks.getLogs.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(page(2));
  render(<AdminLogsScreen firstPage={page(1, "opaque-page-2")} />);

  expect(button("Trang trước").disabled).toBe(true);
  fireEvent.click(button("Trang sau"));
  await screen.findByText("Không tải được trang sau");
  expect(screen.getByText("Câu hỏi 1")).toBeTruthy();
  fireEvent.click(button("Thử lại"));
  await screen.findByText("Trang 2");
  expect(screen.getByText("Câu hỏi 2")).toBeTruthy();
  expect(screen.queryByText("Câu hỏi 1")).toBeNull();
  expect(mocks.getLogs).toHaveBeenNthCalledWith(2, "opaque-page-2", {});
  expect(button("Trang sau").disabled).toBe(true);

  fireEvent.click(button("Trang trước"));
  fireEvent.click(button("Trang sau"));
  expect(screen.getByText("Trang 2")).toBeTruthy();
  expect(mocks.getLogs).toHaveBeenCalledTimes(2);

  mocks.getLogs.mockResolvedValueOnce(page(3));
  fireEvent.click(button("Áp dụng"));
  await screen.findByText("Câu hỏi 3");
  expect(screen.getByText("Trang 1")).toBeTruthy();
  expect(button("Trang trước").disabled).toBe(true);
  expect(mocks.getLogs).toHaveBeenLastCalledWith(null, {});
});

it("reloads the first page with the applied filter and keeps the old rows when reloading fails", async () => {
  mocks.listUsers.mockResolvedValue({ items: [] });
  mocks.getLogs.mockResolvedValueOnce(page(2));
  render(<AdminLogsScreen firstPage={page(1, "opaque-page-2")} />);

  fireEvent.click(button("Trang sau"));
  await screen.findByText("Câu hỏi 2");

  fireEvent.change(screen.getByLabelText("Từ ngày"), { target: { value: "2026-12-01" } });
  mocks.getLogs.mockResolvedValueOnce(page(3, "opaque-page-4"));
  fireEvent.click(button("Áp dụng"));
  await screen.findByText("Câu hỏi 3");

  mocks.getLogs.mockRejectedValueOnce(new Error("offline"));
  fireEvent.click(button("Tải lại"));
  await screen.findByText("Không tải được nhật ký");
  expect(screen.getByText("Câu hỏi 3")).toBeTruthy();

  mocks.getLogs.mockResolvedValueOnce(page(5));
  fireEvent.click(button("Tải lại"));
  await screen.findByText("Câu hỏi 5");
  expect(screen.queryByText("Không tải được nhật ký")).toBeNull();
  expect(screen.getByText("Trang 1")).toBeTruthy();
  expect(mocks.getLogs).toHaveBeenLastCalledWith(null, { from: "2026-12-01", to: undefined, user_id: undefined });
});

it("splits cached batches, resets on resize and only enables the last page once known", async () => {
  mocks.listUsers.mockResolvedValue({ items: [] });
  mocks.getLogs.mockResolvedValueOnce({ items: [row(51), row(52)], next_cursor: null });
  render(<AdminLogsScreen firstPage={{
    items: Array.from({ length: 50 }, (_, i) => row(i + 1)), next_cursor: "after50",
  }} />);

  expect(button("Trang cuối").disabled).toBe(true);
  fireEvent.click(button("Trang 3"));
  expect(screen.getByText("Câu hỏi 21")).toBeTruthy();
  expect(screen.queryByText("Câu hỏi 31")).toBeNull();
  expect(button("Trang 3").getAttribute("aria-current")).toBe("page");
  const size = screen.getByLabelText("Số dòng mỗi trang");
  fireEvent.change(size, { target: { value: "25" } });
  expect(screen.getByText("Câu hỏi 25")).toBeTruthy();
  expect(button("Trang đầu").disabled).toBe(true);
  fireEvent.click(button("Trang sau"));
  expect(screen.getByText("Câu hỏi 26")).toBeTruthy();
  expect(mocks.getLogs).not.toHaveBeenCalled();
  fireEvent.click(button("Trang sau"));
  await screen.findByText("51–52 trên 52 dòng");
  expect(mocks.getLogs).toHaveBeenCalledWith("after50", {});
  fireEvent.change(size, { target: { value: "50" } });
  fireEvent.click(button("Trang cuối"));
  expect(screen.getByText("Câu hỏi 52")).toBeTruthy();
  fireEvent.click(button("Trang đầu"));
  expect(screen.getByText("Câu hỏi 1")).toBeTruthy();
  expect(mocks.getLogs).toHaveBeenCalledTimes(1);
});

it("refreshes with the applied filters and replaces cached pages only after success", async () => {
  mocks.listUsers.mockResolvedValue({ items: [] });
  mocks.getLogs
    .mockResolvedValueOnce(page(2, "old"))
    .mockResolvedValueOnce(page(3))
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce(page(4, "fresh"))
    .mockResolvedValueOnce(page(5));
  render(<AdminLogsScreen firstPage={page(1)} />);
  const date = screen.getByLabelText("Từ ngày");
  fireEvent.change(date, { target: { value: "2026-12-10" } });
  fireEvent.click(button("Áp dụng"));
  await screen.findByText("Câu hỏi 2");
  fireEvent.change(screen.getByLabelText("Số dòng mỗi trang"), { target: { value: "25" } });
  fireEvent.click(button("Trang sau"));
  await screen.findByText("Câu hỏi 3");
  fireEvent.change(date, { target: { value: "2026-12-12" } });
  const refresh = button("Tải lại");
  fireEvent.click(refresh);
  expect(refresh.disabled).toBe(true);
  expect(button("Trang trước").disabled).toBe(true);
  await screen.findByText("Không tải được nhật ký");
  expect(screen.getByText("Câu hỏi 3")).toBeTruthy();
  fireEvent.click(refresh);
  await screen.findByText("Câu hỏi 4");
  expect(mocks.getLogs).toHaveBeenLastCalledWith(null, { from: "2026-12-10" });
  expect(screen.getByDisplayValue("25")).toBeTruthy();
  expect(button("Trang trước").disabled).toBe(true);
  fireEvent.click(button("Trang sau"));
  await screen.findByText("Câu hỏi 5");
  expect(mocks.getLogs).toHaveBeenLastCalledWith("fresh", { from: "2026-12-10" });
});

it("can refresh an empty log", async () => {
  mocks.listUsers.mockResolvedValue({ items: [] });
  mocks.getLogs.mockResolvedValueOnce(page(1));
  render(<AdminLogsScreen firstPage={{ items: [], next_cursor: null }} />);
  fireEvent.click(button("Tải lại"));
  await screen.findByText("Câu hỏi 1");
});
