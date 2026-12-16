import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/types";
import type { FewShotItem, FewShotPage } from "@/types/api";

const mocks = vi.hoisted(() => ({
  listFewShot: vi.fn(),
  approveFewShot: vi.fn(),
  rejectFewShot: vi.fn(),
  setFewShotVerified: vi.fn(),
}));

vi.mock("@/lib/api", async () => {
  const types = await import("@/lib/api/types");
  return { api: mocks, isApiError: (e: unknown) => e instanceof types.ApiError, ApiError: types.ApiError };
});

import { AdminFewShotScreen } from "./AdminFewShotScreen";

function item(id: string, question: string, status: FewShotItem["status"] = "pending"): FewShotItem {
  return {
    id,
    original_question: question,
    question_vi: question,
    sql_query: "SELECT 1",
    source: "feedback",
    status,
    is_verified: status === "approved",
    created_by_email: null,
    feedback_withdrawn: false,
    similar_example: null,
    sample_rows: [],
    approved_by: null,
    updated_at: "2026-12-15T00:00:00Z",
  };
}

const page = (items: FewShotItem[]): FewShotPage => ({ items, next_cursor: null });

beforeEach(() => Object.values(mocks).forEach((m) => m.mockReset()));
afterEach(cleanup);

describe("AdminFewShotScreen", () => {
  it("bỏ GET cũ về sau khi đã duyệt mẫu", async () => {
    const user = userEvent.setup();
    const pendingItem = item("a", "Doanh thu theo tháng");
    let resolveStale!: (p: FewShotPage) => void;
    // Lần 1: bấm sang "Đang dùng" (treo). Lần 2: tải lại sau khi duyệt.
    mocks.listFewShot
      .mockImplementationOnce(() => new Promise<FewShotPage>((r) => (resolveStale = r)))
      .mockResolvedValue(page([]));
    mocks.approveFewShot.mockResolvedValue({ ...pendingItem, status: "approved" });

    render(<AdminFewShotScreen initial={page([pendingItem])} />);
    // "Làm mới" khởi động một GET (treo), rồi duyệt mẫu trong lúc GET đó còn bay.
    await user.click(screen.getByRole("button", { name: /Làm mới|Tải lại/ }));
    await waitFor(() => expect(mocks.listFewShot).toHaveBeenCalledTimes(1));
    await user.click(screen.getByRole("button", { name: /Duyệt/ }));
    await waitFor(() => expect(mocks.approveFewShot).toHaveBeenCalledWith("a"));

    await waitFor(() => expect(screen.queryByText("Doanh thu theo tháng")).toBeNull());
    // GET cũ về muộn, vẫn chứa mẫu đã duyệt: không được hiện lại.
    await act(async () => resolveStale(page([pendingItem])));
    expect(screen.queryByText("Doanh thu theo tháng")).toBeNull();
  });

  it("409: báo 'đã tải lại' chỉ sau khi tải xong", async () => {
    const user = userEvent.setup();
    const pendingItem = item("a", "Doanh thu theo tháng");
    let resolveReload!: (p: FewShotPage) => void;
    mocks.approveFewShot.mockRejectedValue(new ApiError(409, "REVIEW_CONFLICT", "Mẫu đã được xử lý."));
    mocks.listFewShot.mockImplementation(() => new Promise<FewShotPage>((r) => (resolveReload = r)));

    render(<AdminFewShotScreen initial={page([pendingItem])} />);
    await user.click(screen.getByRole("button", { name: /Duyệt/ }));
    await waitFor(() => expect(mocks.listFewShot).toHaveBeenCalledTimes(1));
    expect(screen.queryByText(/đã được tải lại/)).toBeNull();

    resolveReload(page([]));
    expect(await screen.findByText(/Danh sách đã được tải lại/)).toBeTruthy();
  });
});
