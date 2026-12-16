import type { QueryStepMetric } from "@/types/api";

const labels: Record<QueryStepMetric["step"], string> = {
  planner: "Phân tích câu hỏi",
  rag: "Truy xuất ngữ cảnh",
  sql_generation: "Sinh SQL",
  sql_repair: "Sửa SQL tự động",
  estimate: "Kiểm tra SQL và ước tính",
  revise: "Kiểm tra SQL đã chỉnh",
  execute: "Thực thi BigQuery",
  recover: "Khôi phục kết quả",
  insight: "Diễn giải kết quả",
};

const number = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 });
const tokens = (value: number | null) => value == null ? "—" : number.format(value);
const duration = (ms: number) => ms >= 1000
  ? `${number.format(ms / 1000)} giây`
  : `${number.format(ms)} ms`;

export function QueryStepMetrics({ steps }: { steps?: QueryStepMetric[] }) {
  if (!steps?.length) {
    return <p className="mt-4 text-sm text-zinc-500">Chưa có số đo cho lượt hỏi này.</p>;
  }

  const elapsed = steps.reduce((sum, s) => sum + s.elapsed_ms, 0);
  const counts = steps.flatMap(s => [s.prompt_tokens, s.completion_tokens])
    .filter((n): n is number => n != null);
  const total = counts.length ? number.format(counts.reduce((a, b) => a + b, 0)) : "—";
  const partial = steps.some(s => s.gateway_calls > s.usage_calls ||
    (s.gateway_calls > 0 && (s.prompt_tokens == null ||
      (s.step !== "rag" && s.completion_tokens == null))));
  const seen = new Map<string, number>();

  return (
    <section aria-label="Hiệu năng lượt hỏi" className="my-4 rounded-lg border border-zinc-200 dark:border-zinc-800">
      <div className="flex flex-wrap justify-between gap-3 rounded-t-lg bg-zinc-50 px-3 py-2 dark:bg-zinc-900">
        <h3 className="font-medium">Hiệu năng từng bước</h3>
        <p className="flex gap-3 text-sm font-semibold tabular-nums">
          <span>{total} token</span><span>{duration(elapsed)}</span>
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-right text-xs tabular-nums sm:text-sm">
          <caption className="sr-only">Thời gian và token theo thứ tự xử lý</caption>
          <thead className="text-zinc-600 dark:text-zinc-400">
            <tr>
              {["Bước", "Thời gian", "Vào", "Ra", "Cache"].map(label => (
                <th key={label} scope="col" className="whitespace-nowrap px-2 py-2 font-medium first:text-left">{label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {steps.map(s => {
              const attempt = (seen.get(s.step) ?? 0) + 1;
              seen.set(s.step, attempt);
              return (
                <tr key={s.step + attempt} className="border-t border-zinc-100 dark:border-zinc-800">
                  <th scope="row" className="px-2 py-2 text-left font-normal">
                    {labels[s.step] ?? s.step}{attempt > 1 && ` · lần ${attempt}`}
                  </th>
                  <td className="whitespace-nowrap px-2">{duration(s.elapsed_ms)}</td>
                  <td className="px-2">{tokens(s.prompt_tokens)}</td>
                  <td className="px-2">{tokens(s.completion_tokens)}</td>
                  <td className="px-2">{tokens(s.cached_tokens)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="space-y-1 border-t border-zinc-200 px-3 py-2 text-xs leading-5 text-zinc-600 dark:border-zinc-800 dark:text-zinc-400">
        {partial && <p className="font-medium text-amber-700 dark:text-amber-400">Dữ liệu token chưa đầy đủ. Tổng chỉ gồm phần đã ghi nhận.</p>}
        <p>Token vào đã bao gồm cache. Dấu — nghĩa là không áp dụng hoặc chưa có số liệu.</p>
        <p>Thời gian cộng từ các bước đã đo, không tính lúc chờ duyệt.</p>
      </div>
    </section>
  );
}
