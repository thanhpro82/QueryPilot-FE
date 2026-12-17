import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { QueryStepMetrics } from "./QueryStepMetrics";

const step = { step: "sql_repair", elapsed_ms: 12, prompt_tokens: 100, completion_tokens: 20,
  cached_tokens: 50, gateway_calls: 1, usage_calls: 1 } as const;

it("keeps repeated attempts and counts cached input once", () => {
  const html = renderToStaticMarkup(<QueryStepMetrics steps={[step, step]} />);
  expect(html).toContain("240 token");
  expect(html).toContain("24 ms");
  expect(html.match(/Sửa SQL/g)).toHaveLength(2);
});
it("distinguishes legacy, partial and zero usage", () => {
  expect(renderToStaticMarkup(<QueryStepMetrics />)).toContain("Chưa có số đo");
  const html = renderToStaticMarkup(<QueryStepMetrics steps={[{ ...step, usage_calls: 0,
    prompt_tokens: null, completion_tokens: null, cached_tokens: null }]} />);
  expect(html).toContain("chưa đầy đủ");
  expect(html).not.toContain("0 token");
  expect(renderToStaticMarkup(<QueryStepMetrics steps={[{ ...step, prompt_tokens: 0,
    completion_tokens: 0, cached_tokens: 0 }]} />)).toContain("0 token");
});
