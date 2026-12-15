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
| `.env.example` | Template for the setting below |

## Settings

| Variable | Default | Meaning |
|---|---|---|
| `API_URL` | `http://localhost:8080` | Backend address, with no trailing slash and no `/api` |

**`API_URL` is read at build time** by `next.config.mjs`. Set it before `npm run build`. Changing it later has no effect until you build again.

Create your own file from the template and never commit it:

```bash
cp .env.example .env
```

Next.js loads `.env` automatically during `npm run build`.

---

## Run locally

### 1. Install Node.js

Install Node.js 20 or newer (the LTS version) from https://nodejs.org. It includes `npm`. Check with `node -v`.

### 2. Install dependencies

```bash
cd frontend
npm install
```

This installs Next.js, React and Recharts from `package.json`. You don't need to install Next.js globally.

### 3. Run for development

Start the backend first, then:

```bash
npm run dev
```

Open http://localhost:3000. Without the backend, the page shows sample data.

### 4. Run in production mode

```bash
npm run build
npm start
```

---

## Deploy on EC2 (Amazon Linux 2023)

These steps install Node.js, build the app, and run it as a **systemd service** that starts automatically when the server boots and restarts if it crashes.

Next.js listens on port **3000**. API calls to `/api` are forwarded to the backend by `next.config.mjs`, using `API_URL`. If you put Nginx in front of the app, its setup is documented in its own README.

### 1. Install Node.js

```bash
sudo dnf install -y nodejs22
node -v
```

### 2. Get the code

```bash
APP=/home/ec2-user/expense-app
aws s3 cp s3://<BUCKET>/<PATH>/frontend/ $APP --recursive \
  --exclude "node_modules/*" --exclude ".next/*"
```

The instance needs an IAM role with S3 read access.

### 3. Set the backend address and build

```bash
cd $APP
echo "API_URL=http://<BACKEND_ADDRESS>" > .env
npm install
npm run build
sudo chown -R ec2-user:ec2-user $APP
```

Write the address once and check it carefully. A pasted address that is doubled, for example `...amazonaws.comhttp://...`, causes `getaddrinfo ENOTFOUND` errors.

### 4. Create the service

```bash
sudo tee /etc/systemd/system/next-app.service > /dev/null << EOF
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
```

The heredoc is not quoted on purpose, so `$APP` and the path to `npm` are filled in when you run it. Use `sudo tee` rather than `sudo cat >`, because the redirect runs as your normal user.

### 5. Start it and enable it at boot

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now next-app
```

`enable` makes it start on every boot, and `--now` starts it immediately.

### 6. Verify

```bash
sudo systemctl status next-app
curl -I http://localhost:3000/
curl -i http://localhost:3000/api/health
```

The first request should return `200 OK`. `/api/health` returns `200` with `ok` once the backend is reachable.

### Service commands

| Command | What it does |
|---|---|
| `sudo systemctl status next-app` | Show status |
| `sudo systemctl restart next-app` | Restart (after a new build) |
| `sudo systemctl stop next-app` | Stop |
| `sudo journalctl -u next-app -f` | Follow live logs |
| `sudo journalctl -u next-app -n 50` | Last 50 log lines |

### Update the app

```bash
cd /home/ec2-user/expense-app
npm install
npm run build
sudo systemctl restart next-app
```