#!/bin/bash
# ============================================================
# deploy.sh – Tự động triển khai Daily Task Track lên Ubuntu/CentOS
# Chạy với quyền sudo: sudo bash deploy.sh
# ============================================================

set -e  # Dừng nếu có lỗi

# ── Màu sắc terminal ─────────────────────────────────────────
RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'
BLUE='\033[0;34m'; CYAN='\033[0;36m'; BOLD='\033[1m'; NC='\033[0m'

step()  { echo -e "\n${BLUE}${BOLD}▶ $1${NC}"; }
ok()    { echo -e "  ${GREEN}✔ $1${NC}"; }
warn()  { echo -e "  ${YELLOW}⚠ $1${NC}"; }
error() { echo -e "  ${RED}✖ $1${NC}"; exit 1; }

# ── Cấu hình – CHỈNH SỬA Ở ĐÂY ──────────────────────────────
APP_DIR="/var/www/daily-task-track"
APP_PORT=3000
APP_NAME="daily-task-track"
NODE_VERSION=20

echo -e "${CYAN}${BOLD}"
echo "╔══════════════════════════════════════════════════╗"
echo "║   Daily Task Track – Auto Deploy Script         ║"
echo "║   Ubuntu / CentOS                               ║"
echo "╚══════════════════════════════════════════════════╝"
echo -e "${NC}"

# ── Phát hiện hệ điều hành ───────────────────────────────────
if [ -f /etc/os-release ]; then
  . /etc/os-release
  OS=$ID
else
  error "Không xác định được hệ điều hành"
fi
ok "Phát hiện OS: $PRETTY_NAME"

# ── Bước 1: Cập nhật hệ thống ────────────────────────────────
step "Bước 1/8 – Cập nhật hệ thống"
if [[ "$OS" == "ubuntu" || "$OS" == "debian" ]]; then
  apt-get update -qq && apt-get upgrade -y -qq
  apt-get install -y -qq curl git wget unzip ufw
elif [[ "$OS" == "centos" || "$OS" == "rhel" || "$OS" == "rocky" || "$OS" == "almalinux" ]]; then
  yum update -y -q
  yum install -y -q curl git wget unzip firewalld
fi
ok "Hệ thống đã cập nhật"

# ── Bước 2: Cài Node.js ──────────────────────────────────────
step "Bước 2/8 – Cài đặt Node.js v${NODE_VERSION}"
if command -v node &>/dev/null; then
  CURRENT_NODE=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
  if [ "$CURRENT_NODE" -ge "$NODE_VERSION" ]; then
    ok "Node.js $(node -v) đã được cài"
  else
    warn "Node.js $(node -v) cũ, đang nâng cấp lên v${NODE_VERSION}..."
    curl -fsSL https://deb.nodesource.com/setup_${NODE_VERSION}.x | bash -
    apt-get install -y nodejs
  fi
else
  if [[ "$OS" == "ubuntu" || "$OS" == "debian" ]]; then
    curl -fsSL https://deb.nodesource.com/setup_${NODE_VERSION}.x | bash -
    apt-get install -y nodejs
  else
    curl -fsSL https://rpm.nodesource.com/setup_${NODE_VERSION}.x | bash -
    yum install -y nodejs
  fi
  ok "Đã cài Node.js $(node -v)"
fi

# ── Bước 3: Tạo thư mục app ──────────────────────────────────
step "Bước 3/8 – Chuẩn bị thư mục"
mkdir -p "$APP_DIR"
mkdir -p "$APP_DIR/data"
mkdir -p /var/log/daily-task-track
mkdir -p /backup/daily-task-track

# Copy files (từ thư mục hiện tại)
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if [ "$SCRIPT_DIR" != "$APP_DIR" ]; then
  rsync -a --exclude='node_modules' --exclude='data/*.db' \
        --exclude='.env' --exclude='.git' \
        "$SCRIPT_DIR/" "$APP_DIR/"
  ok "Đã copy code vào $APP_DIR"
else
  ok "Code đã ở đúng vị trí $APP_DIR"
fi

# ── Bước 4: Cấu hình .env ────────────────────────────────────
step "Bước 4/8 – Tạo file cấu hình .env"
ADMIN_PASS=""
if [ -f "$APP_DIR/.env" ]; then
  warn ".env đã tồn tại – bỏ qua (không ghi đè)"
else
  JWT_SECRET=$(node -e "console.log(require('crypto').randomBytes(48).toString('hex'))")
  ADMIN_PASS=$(node -e "console.log(require('crypto').randomBytes(6).toString('hex'))")
  cat > "$APP_DIR/.env" << EOF
# Daily Task Track – Production Config
# Tạo tự động bởi deploy.sh vào $(date)
NODE_ENV=production
PORT=${APP_PORT}

# JWT Secret (KHÔNG chia sẻ key này)
JWT_SECRET=${JWT_SECRET}
JWT_EXPIRES_IN=8h

# Database
DB_PATH=./data/database.db
UPLOAD_PATH=./server/uploads

# Super Admin Account Config
ADMIN_USERNAME=admin
ADMIN_PASSWORD=${ADMIN_PASS}
ADMIN_EMAIL=admin@company.com
ADMIN_FULL_NAME=Super Administrator
EOF
  chmod 600 "$APP_DIR/.env"
  ok "Đã tạo .env với JWT_SECRET và mật khẩu Admin ngẫu nhiên"
  warn "JWT_SECRET: ${JWT_SECRET:0:20}... (xem đầy đủ trong $APP_DIR/.env)"
fi

# ── Bước 5: Cài npm packages ─────────────────────────────────
step "Bước 5/8 – Cài đặt dependencies"
cd "$APP_DIR"
npm install --omit=dev --silent
ok "Đã cài xong npm packages"

# ── Bước 6: Cài và cấu hình PM2 ──────────────────────────────
step "Bước 6/8 – Cài đặt PM2"
if ! command -v pm2 &>/dev/null; then
  npm install -g pm2 --silent
  ok "Đã cài PM2 $(pm2 -v)"
else
  ok "PM2 $(pm2 -v) đã được cài"
fi

# Tạo ecosystem config
cat > "$APP_DIR/ecosystem.config.js" << 'EOF'
module.exports = {
  apps: [{
    name: 'daily-task-track',
    script: 'server/index.js',
    cwd: '/var/www/daily-task-track',
    instances: 1,
    autorestart: true,
    watch: false,
    max_memory_restart: '512M',
    env_production: {
      NODE_ENV: 'production'
    },
    log_file: '/var/log/daily-task-track/combined.log',
    out_file: '/var/log/daily-task-track/out.log',
    error_file: '/var/log/daily-task-track/error.log',
    log_date_format: 'YYYY-MM-DD HH:mm:ss',
    merge_logs: true,
  }]
};
EOF

# Start / Restart app
if pm2 list | grep -q "$APP_NAME"; then
  pm2 restart "$APP_NAME" --update-env
  ok "Đã restart app trên PM2"
else
  pm2 start "$APP_DIR/ecosystem.config.js" --env production
  ok "Đã start app với PM2"
fi

# Auto start khi reboot
pm2 startup systemd -u root --hp /root 2>/dev/null || true
pm2 save
ok "PM2 đã được cấu hình khởi động cùng server"

# ── Bước 7: Cài Nginx ────────────────────────────────────────
step "Bước 7/8 – Cài đặt Nginx"
if ! command -v nginx &>/dev/null; then
  if [[ "$OS" == "ubuntu" || "$OS" == "debian" ]]; then
    apt-get install -y -qq nginx
  else
    yum install -y -q nginx
    systemctl enable nginx
  fi
  ok "Đã cài Nginx"
else
  ok "Nginx đã được cài: $(nginx -v 2>&1)"
fi

# Tạo Nginx site config
cat > /etc/nginx/sites-available/$APP_NAME << EOF
# Daily Task Track – Nginx Config
# Tạo bởi deploy.sh

server {
    listen 80;
    listen [::]:80;
    server_name _;    # Nhận tất cả domain/IP – đổi thành domain thực của bạn

    # Giới hạn upload (import CSV/Excel)
    client_max_body_size 10M;

    # Gzip compression
    gzip on;
    gzip_types text/plain text/css application/json application/javascript text/xml application/xml;

    # Security headers
    add_header X-Frame-Options "SAMEORIGIN";
    add_header X-XSS-Protection "1; mode=block";
    add_header X-Content-Type-Options "nosniff";

    location / {
        proxy_pass         http://127.0.0.1:${APP_PORT};
        proxy_http_version 1.1;
        proxy_set_header   Upgrade \$http_upgrade;
        proxy_set_header   Connection 'upgrade';
        proxy_set_header   Host \$host;
        proxy_set_header   X-Real-IP \$remote_addr;
        proxy_set_header   X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header   X-Forwarded-Proto \$scheme;
        proxy_cache_bypass \$http_upgrade;
        proxy_read_timeout 300s;
        proxy_connect_timeout 75s;
    }

    # Serve static files trực tiếp (tối ưu hơn)
    location ~* \.(css|js|png|jpg|jpeg|gif|ico|svg|woff|woff2)$ {
        root /var/www/daily-task-track/public;
        expires 30d;
        add_header Cache-Control "public, immutable";
    }
}
EOF

# Kích hoạt site (Ubuntu)
if [ -d /etc/nginx/sites-enabled ]; then
  ln -sf /etc/nginx/sites-available/$APP_NAME /etc/nginx/sites-enabled/
  rm -f /etc/nginx/sites-enabled/default 2>/dev/null || true
else
  # CentOS – dùng conf.d
  cp /etc/nginx/sites-available/$APP_NAME /etc/nginx/conf.d/$APP_NAME.conf
fi

nginx -t && systemctl reload nginx
ok "Nginx đã được cấu hình và reload"

# ── Bước 8: Cấu hình Firewall ────────────────────────────────
step "Bước 8/8 – Cấu hình Firewall"
if [[ "$OS" == "ubuntu" || "$OS" == "debian" ]]; then
  ufw allow 22/tcp   comment 'SSH'  2>/dev/null || true
  ufw allow 80/tcp   comment 'HTTP' 2>/dev/null || true
  ufw allow 443/tcp  comment 'HTTPS' 2>/dev/null || true
  ufw --force enable 2>/dev/null || true
  ok "UFW firewall: 22, 80, 443 đã mở"
elif [[ "$OS" == "centos" || "$OS" == "rhel" || "$OS" == "rocky" || "$OS" == "almalinux" ]]; then
  systemctl start firewalld && systemctl enable firewalld 2>/dev/null || true
  firewall-cmd --permanent --add-service=http  2>/dev/null || true
  firewall-cmd --permanent --add-service=https 2>/dev/null || true
  firewall-cmd --permanent --add-service=ssh   2>/dev/null || true
  firewall-cmd --reload 2>/dev/null || true
  ok "Firewalld: http, https, ssh đã mở"
fi

# ── Tạo cron job backup DB ────────────────────────────────────
(crontab -l 2>/dev/null; echo "0 2 * * * cp $APP_DIR/data/database.db /backup/daily-task-track/db-\$(date +\%Y\%m\%d).db 2>/dev/null") | crontab - 2>/dev/null || true
ok "Cron job backup DB hàng ngày lúc 2h sáng → /backup/daily-task-track/"

# ── Kiểm tra cuối ────────────────────────────────────────────
echo ""
echo -e "${CYAN}${BOLD}══════════════════════════════════════════════${NC}"
echo -e "${GREEN}${BOLD}  🎉 TRIỂN KHAI THÀNH CÔNG!${NC}"
echo -e "${CYAN}${BOLD}══════════════════════════════════════════════${NC}"
echo ""

SERVER_IP=$(curl -s ifconfig.me 2>/dev/null || hostname -I | awk '{print $1}')
echo -e "  ${BOLD}URL:${NC}       http://${SERVER_IP}"
echo -e "  ${BOLD}App dir:${NC}   ${APP_DIR}"
echo -e "  ${BOLD}Database:${NC}  ${APP_DIR}/data/database.db"
echo -e "  ${BOLD}Logs:${NC}      /var/log/daily-task-track/"
echo ""
if [ -n "$ADMIN_PASS" ]; then
  echo -e "  ${BOLD}Tài khoản Super Admin vừa tạo:${NC}"
  echo -e "  ${GREEN}  Username: admin${NC}"
  echo -e "  ${YELLOW}  Password: ${ADMIN_PASS}${NC}  ← ĐỔI NGAY SAU KHI ĐĂNG NHẬP!"
else
  echo -e "  ${BOLD}Tài khoản Super Admin:${NC}"
  echo -e "  Sử dụng tài khoản / mật khẩu trong file .env hiện tại."
fi
echo ""
echo -e "  ${BOLD}Lệnh PM2 hữu ích:${NC}"
echo -e "    pm2 status"
echo -e "    pm2 logs daily-task-track"
echo -e "    pm2 restart daily-task-track"
echo ""

# Kiểm tra app có chạy không
sleep 2
if curl -sf http://127.0.0.1:$APP_PORT/api/health > /dev/null; then
  echo -e "  ${GREEN}✔ API health check: OK${NC}"
else
  echo -e "  ${YELLOW}⚠ API chưa phản hồi – kiểm tra: pm2 logs ${APP_NAME}${NC}"
fi
echo ""
