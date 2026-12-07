"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/Button";
import { formatBytes } from "@/lib/format";

/**
 * "Xem SQL" thu gọn (US-10 AC2): câu SQL + dung lượng quét ước tính (MiB và byte).
 * Dùng ở `ready` và `completed`.
 */
export function SqlPreview({ sql, estimatedBytes, version }: { sql: string; estimatedBytes: number; version?: number }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="flex flex-col gap-2">
      <Button
        size="sm"
        variant="ghost"
        className="w-fit px-2"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((v) => !v)}
      >
        {open ? "Ẩn SQL" : "Xem SQL"}
      </Button>
      {open && (
        <div id={id} className="flex flex-col gap-1">
          <p className="text-xs text-zinc-600 dark:text-zinc-400">
            Ước tính quét: {formatBytes(estimatedBytes)}
            {version !== undefined && ` · Phiên bản SQL: ${version}`}
          </p>
          <pre className="max-h-64 overflow-auto rounded-md bg-zinc-900 p-3 font-mono text-xs leading-relaxed text-zinc-100">
            <code>{sql}</code>
          </pre>
        </div>
      )}
    </div>
  );
}
