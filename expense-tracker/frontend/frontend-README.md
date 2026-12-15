# Expense tracker: frontend

A dashboard to add, filter, chart and delete expenses.

## Stack
- **Next.js 15:** the React framework (App Router).
- **React 19:** builds the interface from components.
- **Recharts:** bar and donut charts.
- **CSS:** plain CSS with light and dark themes.

## Components
| File | Job |
|---|---|
| `app/layout.js`, `app/page.js`, `app/globals.css` | Page shell, dashboard, styles |
| `components/Header.js` | Totals and theme button |
| `components/ThemeToggle.js` | Light and dark mode |
| `components/ExpenseForm.js` | Add form and validation |
| `components/Charts.js`, `DailyChart.js` | Monthly, category and daily charts |
| `components/ExpenseList.js` | Table, filters, pagination |
| `components/Toast.js` | Success and error messages |
| `lib/useExpenses.js` | Calls the API |
| `lib/data.js` | Categories, colors, sample data, helpers |
| `next.config.mjs` | Forwards `/api` to the backend |

## 1. Install Node.js
Install Node.js 20 or newer (the LTS version) from https://nodejs.org. It includes `npm`. Check with `node -v`.

## 2. Install Next.js and dependencies
    cd frontend
    npm install

This installs Next.js, React and Recharts from `package.json`. You don't need to install Next.js globally.

## 3. Run for development
Start the backend first, then:

    npm run dev

Open http://localhost:3000. Without the backend, the page shows sample data.

## 4. Run in production
    npm run build
    npm start

## Settings
`API_URL` is the backend address (default `http://localhost:8080`). Set it before building. On EC2:

    API_URL=http://BACKEND_PRIVATE_IP:8080 npm run build


#!/bin/bash
set -e
export HOME=/root

dnf install -y nodejs22 nginx

APP=/home/ec2-user/expense-app
aws s3 cp s3://expense-app-code/expense-tracker/frontend/ $APP --recursive \
  --exclude "node_modules/*" --exclude ".next/*"

cd $APP
npm install
npm run build
chown -R ec2-user:ec2-user $APP

cat > /etc/systemd/system/next-app.service << EOF
[Unit]
Description=Next.js Frontend
After=network-online.target
Wants=network-online.target

[Service]
User=ec2-user
WorkingDirectory=$APP
ExecStart=$(command -v npm) start
Environment=NODE_ENV=production
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF

cat > /etc/nginx/nginx.conf << 'EOF'
user nginx;
worker_processes auto;
error_log /var/log/nginx/error.log;
pid /run/nginx.pid;

events { worker_connections 1024; }

http {
    include /etc/nginx/mime.types;
    default_type application/octet-stream;
    access_log /var/log/nginx/access.log;

    server {
        listen 80 default_server;
        server_name _;

        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        location /api/ {
            resolver 169.254.169.253 valid=10s;
            set $go_api "http://internal-expense-app-internal-lb-1271414322.us-east-1.elb.amazonaws.com";
            proxy_pass $go_api;
        }

        location / {
            proxy_pass http://127.0.0.1:3000;
        }
    }
}
EOF

nginx -t
systemctl daemon-reload
systemctl enable --now next-app nginx