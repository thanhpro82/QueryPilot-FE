"use client";

import { AlertTriangle, Bell, MessageSquarePlus, PackageX, RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { api } from "@/lib/api";
import type { LowStockAlerts } from "@/types/api";

/**
 * Chuông cảnh báo hàng tồn kho thấp (M03) trên thanh điều hướng.
 * Dữ liệu được BE cache 15 phút theo ngưỡng `low_stock_threshold`; nếu BE chưa sẵn sàng thì ẩn nhẹ, không làm ảnh hưởng màn hình chính.
 */
export function LowStockBell() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<LowStockAlerts | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  const fetchAlerts = useCallback(async (refresh = false) => {
    setLoading(true);
    setError(false);
    try {
      const res = await api.getLowStockAlerts(refresh);
      setData(res);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    api
      .getLowStockAlerts(false)
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    function onDown(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const count = data?.total_low_stock_products ?? 0;
  const badgeText = count > 99 ? "99+" : String(count);

  function askAiLowStock() {
    const threshold = data?.threshold ?? 3;
    const question = `Thống kê số sản phẩm có tồn kho dưới ${threshold} theo danh mục và trung tâm phân phối`;
    setOpen(false);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("querypilot:prefill", { detail: question }));
    }
    router.push(`/chat?q=${encodeURIComponent(question)}`);
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={
          count > 0
            ? `Thông báo tồn kho thấp: ${count.toLocaleString("vi-VN")} sản phẩm`
            : "Thông báo tồn kho thấp"
        }
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next && !data && !loading) void fetchAlerts(false);
        }}
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink transition-colors duration-150 hover:bg-surface-2"
      >
        <Bell aria-hidden className="h-[18px] w-[18px]" />
        {count > 0 && (
          <span
            aria-hidden
            className="absolute -right-1 -top-1 inline-flex min-w-5 items-center justify-center rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white shadow-sm"
          >
            {badgeText}
          </span>
        )}
      </button>

      {open && (
        <div
          id={panelId}
          className="absolute right-0 top-[calc(100%+0.5rem)] z-50 flex w-[380px] max-w-[calc(100vw-2rem)] flex-col gap-3 rounded-xl border border-line bg-surface p-4 shadow-lg"
        >
          <div className="flex items-center justify-between gap-2 border-b border-line pb-2.5">
            <div className="flex items-center gap-2">
              <AlertTriangle aria-hidden className="h-4 w-4 text-amber-500" />
              <div className="flex flex-col">
                <span className="text-sm font-semibold text-ink">Cảnh báo tồn kho thấp</span>
                {data && (
                  <span className="text-[11px] text-muted">
                    Ngưỡng cấu hình: tồn kho &lt; {data.threshold} sản phẩm
                  </span>
                )}
              </div>
            </div>
            <button
              type="button"
              disabled={loading}
              onClick={() => void fetchAlerts(true)}
              aria-label="Làm mới cảnh báo tồn kho"
              title="Làm mới"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface text-muted transition-colors hover:bg-surface-2 hover:text-ink disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>

          {loading && !data ? (
            <p className="py-4 text-center text-xs text-muted">Đang kiểm tra tồn kho trên BigQuery…</p>
          ) : error && !data ? (
            <p className="py-3 text-center text-xs text-muted">
              Chưa tải được cảnh báo tồn kho. Bấm nút làm mới để thử lại.
            </p>
          ) : data && data.total_low_stock_products === 0 ? (
            <p className="py-3 text-center text-xs text-muted">
              Hiện không có sản phẩm nào dưới ngưỡng {data.threshold}.
            </p>
          ) : data ? (
            <>
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5">
                  <div className="text-[11px] text-muted">Dưới ngưỡng (&lt; {data.threshold})</div>
                  <div className="mt-0.5 text-lg font-bold tabular-nums text-amber-600 dark:text-amber-400">
                    {data.total_low_stock_products.toLocaleString("vi-VN")}
                  </div>
                </div>
                <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-2.5">
                  <div className="flex items-center gap-1 text-[11px] text-muted">
                    <PackageX aria-hidden className="h-3 w-3 text-red-500" />
                    Đã hết hàng (= 0)
                  </div>
                  <div className="mt-0.5 text-lg font-bold tabular-nums text-red-600 dark:text-red-400">
                    {data.out_of_stock_products.toLocaleString("vi-VN")}
                  </div>
                </div>
              </div>

              {data.top_categories.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-muted">Danh mục cần chú ý nhất</span>
                  <div className="flex flex-wrap gap-1.5">
                    {data.top_categories.map((cat) => (
                      <span
                        key={cat.category}
                        className="inline-flex items-center gap-1 rounded-full border border-line bg-surface-2 px-2.5 py-0.5 text-xs text-ink"
                      >
                        <span className="max-w-[140px] truncate">{cat.category}</span>
                        <span className="font-semibold tabular-nums text-amber-600 dark:text-amber-400">
                          {cat.low_stock_count}
                        </span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {data.sample_items.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-muted">Một số sản phẩm sắp hết</span>
                  <ul className="flex max-h-44 flex-col divide-y divide-line overflow-y-auto rounded-lg border border-line">
                    {data.sample_items.slice(0, 5).map((item) => (
                      <li key={item.product_id} className="flex items-center justify-between gap-2 px-2.5 py-2 text-xs">
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-medium text-ink" title={item.product_name}>
                            {item.product_name}
                          </div>
                          <div className="truncate text-[11px] text-muted">
                            {item.category} · {item.warehouse_name}
                          </div>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                            item.stock_qty === 0
                              ? "bg-red-500/15 text-red-600 dark:text-red-400"
                              : "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                          }`}
                        >
                          Còn {item.stock_qty}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <Button variant="secondary" size="sm" className="w-full" onClick={askAiLowStock}>
                <MessageSquarePlus aria-hidden className="h-4 w-4" />
                Hỏi AI phân tích tồn kho thấp
              </Button>
            </>
          ) : null}
        </div>
      )}
    </div>
  );
}
