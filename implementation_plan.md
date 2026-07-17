# Daily Task Track – Kế hoạch triển khai

## Tổng quan

Ứng dụng **Daily Task Track** giúp nhân sự ghi chép, quản lý công việc hàng ngày và nộp báo cáo cuối ngày. Phía quản trị có phân quyền đa cấp theo team. Danh sách team và role được import từ file CSV/Excel.

## Stack công nghệ

| Layer | Công nghệ |
|---|---|
| Frontend | HTML5, Vanilla CSS, Vanilla JS (Single-page, module-based) |
| Backend | Node.js + Express.js |
| Database | SQLite (via `better-sqlite3`) – gọn nhẹ, không cần cài đặt DB riêng |
| Auth | JWT (JSON Web Token) |
| File import | `csv-parse` + `xlsx` (SheetJS) |
| Export | `xlsx` (SheetJS) + `pdfkit` (PDF) |

---

## Phân quyền (Role hierarchy)

```
Super Admin
  └─ Manager (xem tất cả team)
       └─ Team Leader (chỉ xem team mình phụ trách)
            └─ Employee (chỉ xem/sửa task của bản thân)
```

| Quyền | Super Admin | Manager | Team Leader | Employee |
|---|:---:|:---:|:---:|:---:|
| Quản lý user/team | ✅ | ❌ | ❌ | ❌ |
| Import CSV/Excel | ✅ | ❌ | ❌ | ❌ |
| Xem báo cáo tất cả | ✅ | ✅ | ❌ | ❌ |
| Xem báo cáo team | ✅ | ✅ | ✅ | ❌ |
| Xuất file báo cáo | ✅ | ✅ | ✅ | ❌ |
| Tạo/sửa task | ✅ | ✅ | ✅ | ✅ |
| Nộp báo cáo ngày | - | - | - | ✅ |
| Duyệt báo cáo | ✅ | ✅ | ✅ | ❌ |

---

## Cấu trúc thư mục

```
Daily Task Track/
├── server/
│   ├── index.js              # Entry point Express server
│   ├── database.js           # SQLite setup & migrations
│   ├── routes/
│   │   ├── auth.js           # Login/logout
│   │   ├── tasks.js          # CRUD tasks
│   │   ├── reports.js        # Daily reports
│   │   ├── teams.js          # Team management
│   │   └── import.js         # Import CSV/Excel
│   ├── middleware/
│   │   └── auth.js           # JWT middleware + role guards
│   └── uploads/              # Temporary import files
├── public/
│   ├── index.html            # Main shell
│   ├── css/
│   │   ├── main.css          # Design system + variables
│   │   ├── components.css    # Reusable components
│   │   └── pages.css         # Page-specific styles
│   ├── js/
│   │   ├── app.js            # Router + state management
│   │   ├── api.js            # Fetch wrapper
│   │   ├── auth.js           # Login page
│   │   ├── tasks.js          # Task management page
│   │   ├── reports.js        # Reports page
│   │   ├── admin/
│   │   │   ├── dashboard.js  # Admin overview
│   │   │   ├── teams.js      # Team management
│   │   │   └── import.js     # Import page
│   │   └── components/
│   │       ├── sidebar.js    # Navigation sidebar
│   │       ├── modal.js      # Modal dialogs
│   │       └── toast.js      # Notifications
│   └── assets/              # Icons, images
├── sample-data/
│   ├── teams_sample.csv      # Mẫu file import CSV
│   └── teams_sample.xlsx     # Mẫu file import Excel
├── package.json
└── .env
```

---

## Schema Database (SQLite)

### Bảng `users`
- `id`, `username`, `password_hash`, `full_name`, `email`, `role`, `team_id`, `created_at`, `is_active`

### Bảng `teams`
- `id`, `name`, `description`, `manager_id`, `created_at`

### Bảng `tasks`
- `id`, `user_id`, `title`, `description`, `status` (todo/in_progress/done), `priority` (low/medium/high), `due_date`, `created_at`, `updated_at`

### Bảng `daily_reports`
- `id`, `user_id`, `report_date`, `summary`, `tasks_done`, `tasks_in_progress`, `blockers`, `plan_tomorrow`, `submitted_at`, `reviewed_by`, `review_status` (pending/approved/rejected), `review_note`

---

## Màn hình chính

### 1. Đăng nhập (`/login`)
- Form đăng nhập với animation
- JWT lưu vào localStorage

### 2. Dashboard Nhân viên (`/dashboard`)
- Tổng quan task hôm nay
- Quick add task
- Trạng thái báo cáo ngày

### 3. Quản lý Task (`/tasks`)
- Kanban board: Todo / In Progress / Done
- Thêm, sửa, xóa task
- Lọc theo ngày, ưu tiên

### 4. Nộp báo cáo (`/report`)
- Form cuối ngày: tóm tắt, task hoàn thành, task đang làm, blockers, kế hoạch ngày mai
- Tự động điền từ tasks trong ngày

### 5. Admin Dashboard (`/admin`)
- Tổng quan tất cả team (Super Admin / Manager)
- Báo cáo chờ duyệt
- Biểu đồ tiến độ

### 6. Quản lý Team (`/admin/teams`)
- Xem danh sách team, thành viên
- Import từ CSV/Excel

### 7. Import dữ liệu (`/admin/import`)
- Kéo thả file CSV/Excel
- Preview trước khi import
- Validate dữ liệu

### 8. Xem báo cáo (`/admin/reports`)
- Lọc theo team, ngày, trạng thái
- Duyệt/từ chối báo cáo
- Xuất Excel/PDF

---

## Format file import CSV/Excel

```csv
username,full_name,email,role,team_name,password
john.doe,John Doe,john@company.com,employee,Dev Team,Pass@123
jane.smith,Jane Smith,jane@company.com,team_leader,Dev Team,Pass@123
```

---

## Open Questions (đã giải đáp)
- ✅ Storage: SQLite + Node.js backend
- ✅ Import format: CSV + Excel
- ✅ Báo cáo: Lưu trên app + xuất file
- ✅ Phân quyền: 4 cấp (Super Admin > Manager > Team Leader > Employee)

## Kế hoạch triển khai

1. **Phase 1** – Backend: Setup Node.js + Express + SQLite + JWT auth
2. **Phase 2** – Database schema & migrations
3. **Phase 3** – API routes (auth, tasks, reports, teams, import)
4. **Phase 4** – Frontend design system (CSS)
5. **Phase 5** – Frontend pages (Login, Dashboard, Tasks, Report)
6. **Phase 6** – Admin pages (Dashboard, Teams, Import, Reports)
7. **Phase 7** – Sample data files
8. **Phase 8** – Test & polish

## Xác minh

- Chạy `npm start` và kiểm tra server khởi động thành công
- Đăng nhập với tài khoản Super Admin mặc định
- Import file CSV mẫu
- Nhân viên tạo task và nộp báo cáo
- Team Leader duyệt báo cáo
- Xuất Excel/PDF
