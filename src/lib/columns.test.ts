import { expect, it } from "vitest";
import { getColumnLabel } from "./columns";

// L2 (UAT #62): hai cột này hiện tên thô trong bảng kết quả và tệp CSV.
it("hiện nhãn tiếng Việt cho cột danh_muc", () => {
  expect(getColumnLabel("danh_muc")).toBe("Danh mục");
});

it("hiện nhãn tiếng Việt cho cột so_luong_san_pham", () => {
  expect(getColumnLabel("so_luong_san_pham")).toBe("Số lượng sản phẩm");
});

// L2 còn sót (QA kiểm lại #62): model tự đặt tên cột nên mỗi lần có thể khác.
it("hiện nhãn tiếng Việt cho các biến thể cột số lượng sản phẩm QA gặp", () => {
  expect(getColumnLabel("so_san_pham")).toBe("Số sản phẩm");
  expect(getColumnLabel("so_luong_san_pham_hien_co")).toBe("Số lượng sản phẩm hiện có");
});

it("cột chưa có nhãn: bỏ dấu gạch dưới và viết hoa chữ đầu thay vì hiện tên kỹ thuật", () => {
  expect(getColumnLabel("ty_le_hoan_tra_theo_kho")).toBe("Ty le hoan tra theo kho");
  expect(getColumnLabel("__tong__ban_ra_")).toBe("Tong ban ra");
  expect(getColumnLabel("warehouse_city")).toBe("Warehouse city");
});
