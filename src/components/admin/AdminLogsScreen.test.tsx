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
