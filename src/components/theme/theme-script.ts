/**
 * Chống nháy màu khi tải trang (Việc 3): đoạn script chạy trong <head> TRƯỚC khi trình duyệt vẽ,
 * đặt data-theme ("light" | "dark") và data-theme-pref ("light" | "dark" | "system") lên <html>.
 * Đọc localStorage trong try/catch (chế độ riêng tư hoặc bị chặn lưu trữ → coi như "system").
 * Giữ đồng bộ khóa và giá trị với theme-store.ts.
 */
export const THEME_STORAGE_KEY = "qp-theme";

export const THEME_INIT_SCRIPT = `(function(){var d=document.documentElement,p="system";try{var s=localStorage.getItem("${THEME_STORAGE_KEY}");if(s==="light"||s==="dark"||s==="system")p=s}catch(e){}var t=p;if(p==="system"){try{t=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}catch(e){t="light"}}d.setAttribute("data-theme",t);d.setAttribute("data-theme-pref",p);d.style.colorScheme=t})();`;
