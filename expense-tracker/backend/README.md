# Expense tracker: backend

A REST API that stores and returns expenses.

## Stack

- **Go (1.22 or newer):** compiles to a single binary. Routing uses the standard `net/http` package.
- **MySQL 8 / Aurora MySQL:** the database.
- **go-sql-driver/mysql:** connects Go to MySQL.

## Components

| File | Job |
|---|---|
| `main.go` | Reads settings, connects to the database, starts the server, health check |
| `internal/expense/handler.go` | HTTP routes and validation |
| `internal/expense/store.go` | SQL queries |
| `go.mod`, `go.sum` | Dependencies. Commit both files |
| `.env.example` | Template for the settings below |
| `../database/schema.sql` | Creates the database and table |

## API

| Method and path | Result |
|---|---|
| `GET /api/expenses` | All expenses |
| `GET /api/expenses/page?page=1&pageSize=10` | One page; optional `from`, `to`, `category` |
| `POST /api/expenses` | Add an expense |
| `DELETE /api/expenses/{id}` | Delete an expense |
| `GET /api/health` | `ok` if the database is reachable, otherwise `503` |

## Settings

The app reads real environment variables. It does not read a `.env` file by itself. On a server, systemd loads the file for it (see below).

| Variable | Default | Meaning |
|---|---|---|
| `DB_HOST` | `127.0.0.1:3306` | Database host **and port** |
| `DB_USER` | `root` | Database user |
| `DB_PASSWORD` | empty | Database password |
| `DB_NAME` | `expenses_db` | Database name |
| `DB_CA` | empty | Path to the CA file; turns on verified TLS |
| `ADDR` | `:8080` | Listen address |

Create your own settings file from the template and never commit it:

```bash
cp .env.example .env
```

---

## Run locally

### 1. Install Go and MySQL

- **Windows or macOS:** install Go from https://go.dev/dl and MySQL from https://dev.mysql.com/downloads
- **Ubuntu 24.04:** `sudo apt update && sudo apt install -y golang-go mysql-server`

Check with `go version`. No separate web framework is needed.

### 2. Create the database

From the project root:

```bash
mysql -u root -p -e "source database/schema.sql"
```

On Ubuntu, use `sudo mysql -e "source database/schema.sql"`, then create a user for the app (choose your own password):

```bash
sudo mysql -e "CREATE USER 'app'@'localhost' IDENTIFIED BY 'ChangeMe123!'; GRANT SELECT, INSERT, DELETE ON expenses_db.* TO 'app'@'localhost';"
```

### 3. Install dependencies

```bash
cd backend
go mod tidy
```

This downloads the MySQL driver and creates `go.sum`. Without it the build fails with `missing go.sum entry`.

### 4. Run

Linux or macOS:

```bash
DB_USER=root DB_PASSWORD=yourpassword go run .
```

On Ubuntu, use the `app` user created above: `DB_USER=app DB_PASSWORD='ChangeMe123!' go run .`

Windows PowerShell:

```powershell
$env:DB_USER="root"; $env:DB_PASSWORD="yourpassword"; go run .
```

The API runs at http://localhost:8080. Test it at http://localhost:8080/api/health

---

## Deploy on EC2 (Amazon Linux 2023)

These steps install Go, build the app, and run it as a **systemd service** that starts automatically when the server boots and restarts if it crashes.

### 1. Install Go

```bash
sudo dnf install -y golang
go version
```

### 2. Get the code and build

```bash
cd /home/ec2-user
aws s3 cp s3://<BUCKET>/<PATH>/backend/ /home/ec2-user/backend --recursive

mkdir -p /home/ec2-user/app
cd /home/ec2-user/backend
go mod tidy
go build -o /home/ec2-user/app/app .
```

The instance needs an IAM role with S3 read access, and internet access (for example through a NAT gateway) so `go mod tidy` can download the MySQL driver.

For Graviton (ARM) instances the build happens on the instance, so no extra flags are needed. To build on another machine instead, use `GOOS=linux GOARCH=amd64 go build -o app .` (or `GOARCH=arm64`).

### 3. Create the settings file

```bash
cat > /home/ec2-user/app/.env << 'EOF'
DB_HOST=<DB_ENDPOINT>:3306
DB_USER=<DB_USER>
DB_PASSWORD=<DB_PASSWORD>
DB_NAME=expenses_db
ADDR=:8080
EOF
chmod 600 /home/ec2-user/app/.env
```

Use plain `KEY=value` lines. Do not add `export` or quotes around values.

**Optional TLS for Aurora / RDS:** download the CA bundle and add `DB_CA`:

```bash
curl -fsSL -o /home/ec2-user/app/global-bundle.pem https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem
echo "DB_CA=/home/ec2-user/app/global-bundle.pem" >> /home/ec2-user/app/.env
```

For Aurora, set `DB_HOST` to the cluster (writer) endpoint.

### 4. Create the service

Use `sudo tee`. A plain `sudo cat > file` does not work, because the redirect runs as your normal user.

```bash
sudo tee /etc/systemd/system/go-app.service > /dev/null << 'EOF'
[Unit]
Description=Go Expense API
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=ec2-user
WorkingDirectory=/home/ec2-user/app
EnvironmentFile=/home/ec2-user/app/.env
ExecStart=/home/ec2-user/app/app
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF

sudo chown -R ec2-user:ec2-user /home/ec2-user/app
```

### 5. Start it and enable it at boot

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now go-app
```

`enable` makes it start on every boot, and `--now` starts it immediately.

### 6. Verify

```bash
sudo systemctl status go-app
curl -i http://localhost:8080/api/health
```

You should see `active (running)` and `200 OK` with `ok`.

To prove it survives a reboot:

```bash
sudo reboot
# after reconnecting:
sudo systemctl status go-app
```

### Service commands

| Command | What it does |
|---|---|
| `sudo systemctl status go-app` | Show status |
| `sudo systemctl restart go-app` | Restart (after changing `.env` or the binary) |
| `sudo systemctl stop go-app` | Stop |
| `sudo systemctl disable go-app` | Do not start at boot |
| `sudo journalctl -u go-app -f` | Follow live logs |
| `sudo journalctl -u go-app -n 50` | Last 50 log lines |

### Update the app

```bash
cd /home/ec2-user/backend
go build -o /home/ec2-user/app/app .
sudo systemctl restart go-app
```