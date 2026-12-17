import { expect, it } from "vitest";
import { getColumnLabel } from "./columns";

// L2 (UAT #62): hai cột này hiện tên thô trong bảng kết quả và tệp CSV.
it("hiện nhãn tiếng Việt cho cột danh_muc", () => {
  expect(getColumnLabel("danh_muc")).toBe("Danh mục");
});

it("hiện nhãn tiếng Việt cho cột so_luong_san_pham", () => {
  expect(getColumnLabel("so_luong_san_pham")).toBe("Số lượng sản phẩm");
});
