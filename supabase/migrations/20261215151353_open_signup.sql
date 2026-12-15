-- =====================================================================
-- Mở đăng ký cho mọi người: bỏ trigger chặn email ngoài danh sách mời.
-- Bảng allowed_emails được giữ lại (không còn dùng) để có thể bật lại sau
-- bằng cách tạo lại trigger trong 20261215000000_init.sql.
-- =====================================================================

drop trigger if exists enforce_email_allowlist on auth.users;
drop function if exists public.enforce_email_allowlist();
