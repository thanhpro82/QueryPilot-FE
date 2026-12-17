/**
 * Điểm vào duy nhất của lớp API cho giao diện: `import { api } from "@/lib/api"`.
 * Chọn bản mock/real theo NEXT_PUBLIC_API_MODE (mặc định mock, build không cần biến môi trường).
 */

import { apiMode } from "@/lib/config";
import { mockApi } from "./mock";
import { realApi } from "./real";
import type { ApiClient } from "./types";

export const api: ApiClient = apiMode === "real" ? realApi : mockApi;

export { ApiError, isApiError } from "./types";
export type { ApiClient, SnapshotListener } from "./types";
export { configureAuth } from "./http";
