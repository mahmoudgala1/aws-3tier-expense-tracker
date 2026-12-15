![Architecture diagram](docs/architecture-animated.gif)

## Step 1: S3 Buckets

Two S3 buckets are created first. One holds the application code, and the other will collect the network logs.

| Bucket | Purpose |
|---|---|
| `expense-app-code` | Stores the application code that EC2 instances download |
| `expense-app-vpc-flow-logs` | Receives the VPC flow logs |

### Buckets

Both buckets are in `us-east-1` (N. Virginia).

<p align="center">
  <img src="docs/images/s3/s3-buckets.png" alt="S3 console showing the expense-app-code and expense-app-vpc-flow-logs buckets" width="800">
</p>
<p align="center"><em>Figure 1: The two S3 buckets</em></p>

### Code layout

The code bucket keeps each tier in its own folder under `expense-tracker/`.

<p align="center">
  <img src="docs/images/s3/expense-tracker-code.png" alt="Contents of the expense-tracker folder: backend, database, frontend, nginx and README.md" width="800">
</p>
<p align="center"><em>Figure 2: Code uploaded to the <code>expense-app-code</code> bucket</em></p>

## Step 2: Network (VPC)

The app runs in its own VPC, split into three tiers (web, app and database) across two Availability Zones for high availability.

### VPC

<p align="center">
  <img src="docs/images/network/vpc.png" alt="expense-app-vpc in the VPC console" width="800">
</p>
<p align="center"><em>Figure 3: The VPC</em></p>

### Subnets

Six subnets, two per tier, spread over `us-east-1a` and `us-east-1b`.

| Subnet | Tier | Type | Availability Zone |
|---|---|---|---|
| `expense-app-web-1` | Web | Public | us-east-1a |
| `expense-app-web-2` | Web | Public | us-east-1b |
| `expense-app-app-1` | App | Private | us-east-1a |
| `expense-app-app-2` | App | Private | us-east-1b |
| `expense-app-db-1` | Database | Private | us-east-1a |
| `expense-app-db-2` | Database | Private | us-east-1b |

<p align="center">
  <img src="docs/images/network/subnets.png" alt="The six expense-app subnets across two Availability Zones" width="800">
</p>
<p align="center"><em>Figure 4: The six subnets</em></p>

### Gateways

| Resource | Count | Purpose |
|---|---|---|
| Internet gateway | 1 | Internet access for the public subnets |
| NAT gateway | 2 (one per AZ, in the public subnets) | Outbound internet access for the private subnets |

<p align="center">
  <img src="docs/images/network/internetgateway.png" alt="Internet gateway attached to expense-app-vpc" width="800">
</p>
<p align="center"><em>Figure 5: The internet gateway</em></p>

### Route tables

| Route table | Used by | Routes |
|---|---|---|
| Web | `web-1`, `web-2` | Internet gateway |
| App | `app-1`, `app-2` | NAT gateway |
| Database | `db-1`, `db-2` | Local only (no internet route) |

<p align="center">
  <img src="docs/images/network/routetables.png" alt="The web, app and database route tables" width="800">
</p>
<p align="center"><em>Figure 6: The route tables</em></p>

### Security groups

Each tier only accepts traffic from the tier in front of it.

| Security group | Allows | From |
|---|---|---|
| External load balancer | HTTP 80 | Internet |
| Web | HTTP 80 | External load balancer |
| Internal load balancer | HTTP 80 | Web |
| App | TCP 8080 | Internal load balancer |
| Database (Aurora MySQL) | TCP 3306 | App |

```
Internet -> External LB :80 -> Web :80 -> Internal LB :80 -> App :8080 -> Aurora MySQL :3306
```

<p align="center">
  <img src="docs/images/network/securitygroups.png" alt="The five expense-app security groups" width="800">
</p>
<p align="center"><em>Figure 7: The security groups</em></p>

### Whole VPC
 
The resource map shows how the subnets, route tables and gateways connect.
 
<p align="center">
  <img src="docs/images/network/whole-vpc.png" alt="VPC resource map showing subnets, route tables and gateways" width="800">
</p>
<p align="center"><em>Figure 8: The complete VPC</em></p>

## Step 3: Database (Aurora MySQL)

The data tier is an Amazon Aurora MySQL cluster with one writer and one reader, placed in the private database subnets.

### DB subnet group

A DB subnet group tells Aurora which subnets it may use. It contains the two database subnets, one in each Availability Zone.

| Setting | Value |
|---|---|
| Name | `expense-app-db-subnet-group` |
| VPC | `expense-app-vpc` |
| Subnets | `expense-app-db-1` (us-east-1a), `expense-app-db-2` (us-east-1b) |

<p align="center">
  <img src="docs/images/database/databasesubnetgroup.png" alt="DB subnet group with the two database subnets" width="800">
</p>
<p align="center"><em>Figure 9: The DB subnet group</em></p>

### Aurora cluster

| Setting | Value |
|---|---|
| Engine | Aurora (MySQL compatible) |
| Instances | 1 writer and 1 reader, in different Availability Zones |
| Instance class | `db.t3.medium` |
| Master username | `admin` |
| Master password | Self managed |
| VPC and subnet group | `expense-app-vpc` and `expense-app-db-subnet-group` |
| Public access | No |
| Security group | Database security group (TCP 3306 from the app tier only) |

The writer handles reads and writes. The reader serves read-only queries and takes over if the writer fails.

<p align="center">
  <img src="docs/images/database/databasecluster.png" alt="Aurora cluster with its writer and reader instances" width="800">
</p>
<p align="center"><em>Figure 10: The Aurora cluster</em></p>

### Endpoints

| Endpoint | Used for |
|---|---|
| Cluster (writer) endpoint | The application connects here. It always points to the current writer |
| Reader endpoint | Read-only connections. Not used by the app yet |

## Step 4: Test app server

Before automating anything, a single EC2 instance in the app tier is used to check that the code builds, the database is reachable and the API runs as a service.

### Instance

| Setting | Value |
|---|---|
| Name | `expense-app-test-server` |
| AMI | Amazon Linux 2023 |
| Instance type | `t3.micro` |
| VPC | `expense-app-vpc` |
| Subnet | `expense-app-app-1` (private) |
| Auto-assign public IP | Disabled |
| Security group | App security group |
| IAM instance profile | `LabInstanceProfile` (S3 read access) |

The instance is private, so connect to it with Session Manager. It reaches S3 and the internet through the NAT gateway.

### 1. Copy the code from S3

```bash
aws s3 cp s3://expense-app-code/expense-tracker/backend/ /home/ec2-user/backend --recursive
aws s3 cp s3://expense-app-code/expense-tracker/database/ /home/ec2-user/database --recursive
```

### 2. Install the MySQL client and Go

```bash
sudo dnf install -y mariadb105 golang
go version
```

### 3. Test the database connection

Use the **cluster (writer) endpoint**.

```bash
mysql -h <CLUSTER_ENDPOINT> -P 3306 -u admin -p -e "SELECT VERSION();"
```

A version number means the app tier can reach Aurora. A timeout usually means the database security group does not allow port 3306 from the app security group.

<p align="center">
  <img src="docs/images/app/testdb.png" alt="MySQL client connecting to the Aurora cluster and returning the version" width="800">
</p>
<p align="center"><em>Figure 12: Testing the database connection</em></p>

### 4. Apply the schema

Run this once.

```bash
mysql -h <CLUSTER_ENDPOINT> -P 3306 -u admin -p < /home/ec2-user/database/schema.sql
mysql -h <CLUSTER_ENDPOINT> -u admin -p -e "USE expenses_db; SHOW TABLES;"
```

The `expenses` table should be listed.

<p align="center">
  <img src="docs/images/app/schema.png" alt="Schema applied and the expenses table listed" width="800">
</p>
<p align="center"><em>Figure 13: Applying the schema</em></p>

### 5. Build the app

```bash
cd /home/ec2-user/backend
go mod tidy
mkdir -p /home/ec2-user/app
go build -o /home/ec2-user/app/app .
```

### 6. Create the service

Settings file:

```bash
cat > /home/ec2-user/app/.env << 'EOF'
DB_HOST=<CLUSTER_ENDPOINT>:3306
DB_USER=admin
DB_PASSWORD=<DB_PASSWORD>
DB_NAME=expenses_db
ADDR=:8080
EOF
chmod 600 /home/ec2-user/app/.env
```

Systemd service:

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
sudo systemctl daemon-reload
sudo systemctl enable --now go-app
```

### 7. Test the service

```bash
sudo systemctl status go-app
curl -i http://localhost:8080/api/health
curl -i http://localhost:8080/api/expenses
```

`/api/health` returns `200` with `ok`, which also confirms the API can query the database. If it fails, check the logs with `sudo journalctl -u go-app -n 50`.

## Step 5: App tier (AMI, load balancer and Auto Scaling)

The tested app server is turned into an image, and an Auto Scaling group launches identical copies of it behind an internal load balancer.

```
Web tier -> Internal LB :80 -> Target group :8080 -> App instances (Auto Scaling group)
```

### 1. AMI

The AMI is created from `expense-app-test-server`, after the service was tested in step 4. It already contains the built app, the settings file and the enabled service, so new instances start serving without any extra setup.

| Setting | Value |
|---|---|
| Source instance | `expense-app-test-server` |
| AMI name | `expense-app-app-ami` |


### 2. Launch template

| Setting | Value |
|---|---|
| Name | `expense-app-app-lt` |
| AMI | `expense-app-app-ami` |
| Instance type | `t3.micro` |
| Security group | App security group |
| IAM instance profile | `LabInstanceProfile` |
| User data | None needed |


### 3. Target group

| Setting | Value |
|---|---|
| Name | `expense-app-app-tg` |
| Target type | Instances |
| Protocol and port | HTTP **8080** |
| VPC | `expense-app-vpc` |
| Health check path | `/api/health` |

The health check calls the API, which also tests the database connection. Targets are registered automatically by the Auto Scaling group.

<p align="center">
  <img src="docs/images/app/targergroup.png" alt="The app target group and its health check settings" width="800">
</p>
<p align="center"><em>Figure 17: The target group</em></p>

### 4. Internal load balancer

| Setting | Value |
|---|---|
| Name | `expense-app-internal-lb` |
| Type | Application Load Balancer |
| Scheme | Internal |
| VPC | `expense-app-vpc` |
| Subnets | `expense-app-app-1` and `expense-app-app-2` |
| Security group | Internal load balancer security group |
| Listener | HTTP **80** forwarding to `expense-app-app-tg` |

The web tier sends its `/api` requests to this load balancer's DNS name.

<p align="center">
  <img src="docs/images/app/loadbalancer.png" alt="The internal load balancer and its listener" width="800">
</p>
<p align="center"><em>Figure 18: The internal load balancer</em></p>

### 5. Auto Scaling group

| Setting | Value |
|---|---|
| Name | `expense-app-app-asg` |
| Launch template | `expense-app-app-lt` |
| VPC and subnets | `expense-app-vpc`, `expense-app-app-1` and `expense-app-app-2` |
| Load balancing | Attach to `expense-app-app-tg` |
| Health checks | Turn on Elastic Load Balancing health checks |
| Desired, minimum, maximum capacity | 2, 2, 3 |

Instances are spread over both Availability Zones, and an unhealthy instance is replaced automatically.

<p align="center">
  <img src="docs/images/app/autoscaling.png" alt="The app Auto Scaling group with two healthy instances" width="800">
</p>
<p align="center"><em>Figure 19: The Auto Scaling group</em></p>

### Check

Both targets in `expense-app-app-tg` should show **Healthy**.

<p align="center">
  <img src="docs/images/app/healthy.png" alt="Both app targets healthy" width="800">
</p>
<p align="center"><em>Figure 20: Healthy targets</em></p>

## Step 6: Test web server

A single EC2 instance in the web tier is used to check that the frontend builds, Nginx proxies to it, and both run as services.

### Instance

| Setting | Value |
|---|---|
| Name | `expense-app-test-web-server` |
| AMI | Amazon Linux 2023 |
| Instance type | `t3.micro` |
| VPC | `expense-app-vpc` |
| Subnet | `expense-app-web-1` (public) |
| Security group | Web security group |
| IAM instance profile | `LabInstanceProfile` (S3 read access) |

Connect with Session Manager. If `npm run build` is killed, the instance ran out of memory, so use `t3.small`.

### 1. Copy the frontend and Nginx files from S3

```bash
aws s3 cp s3://expense-app-code/expense-tracker/frontend/ /home/ec2-user/frontend --recursive \
  --exclude "node_modules/*" --exclude ".next/*"
aws s3 cp s3://expense-app-code/expense-tracker/nginx/ /home/ec2-user/nginx --recursive
```

### 2. Install Nginx and Node.js

```bash
sudo dnf install -y nginx nodejs22
node -v
nginx -v
```

### 3. Build the app

`API_URL` is read at build time, so set it before building. Use the **internal load balancer** address.

```bash
cd /home/ec2-user/frontend
echo "API_URL=http://<INTERNAL_LB_DNS>" > .env
npm install
npm run build
```

### 4. Create the services

Next.js service:

```bash
sudo tee /etc/systemd/system/next-app.service > /dev/null << EOF
[Unit]
Description=Next.js Frontend
After=network-online.target
Wants=network-online.target

[Service]
User=ec2-user
WorkingDirectory=/home/ec2-user/frontend
ExecStart=$(command -v npm) start
Environment=NODE_ENV=production
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF
```

Nginx configuration and start:

```bash
sudo cp /home/ec2-user/nginx/nginx.conf /etc/nginx/nginx.conf
sudo nginx -t

sudo systemctl daemon-reload
sudo systemctl enable --now next-app nginx
```

Both services start automatically when the server boots.

### 5. Test the services

```bash
sudo systemctl status next-app nginx
curl -I http://localhost:3000/
curl -I http://localhost/
curl -i http://localhost/api/health
```

| Request | Expected | If it fails |
|---|---|---|
| `localhost:3000` | `200 OK` | Next.js is not running. Check `sudo journalctl -u next-app -n 50` |
| `localhost/` | `200 OK` | Nginx cannot reach Next.js (`502`), or the config is wrong |
| `localhost/api/health` | `200` with `ok` | The internal load balancer or the app tier is unreachable (`504`) |

<p align="center">
  <img src="docs/images/web/website.png" alt="Both services running and the requests returning 200" width="800">
</p>
<p align="center"><em>Figure 16: The web services running and responding</em></p>

## Step 7: Web tier (AMI, load balancer and Auto Scaling)

The tested web server is turned into an image, and an Auto Scaling group launches identical copies of it behind an internet-facing load balancer. This is the only entry point for users.

```
Internet -> External LB :80 -> Target group :80 -> Web instances (Auto Scaling group) -> Internal LB
```

### 1. AMI

The AMI is created from `expense-app-test-web-server`, after Nginx and Next.js were tested in step 8. It already contains the built frontend, the Nginx configuration and both enabled services, so new instances start serving without any extra setup.

| Setting | Value |
|---|---|
| Source instance | `expense-app-test-web-server` |
| AMI name | `expense-app-web-ami` |


### 2. Launch template

| Setting | Value |
|---|---|
| Name | `expense-app-web-lt` |
| AMI | `expense-app-web-ami` |
| Instance type | `t3.micro` |
| Security group | Web security group |
| IAM instance profile | `LabInstanceProfile` |
| User data | None needed |

### 3. Target group

| Setting | Value |
|---|---|
| Name | `expense-app-web-tg` |
| Target type | Instances |
| Protocol and port | HTTP **80** (Nginx) |
| VPC | `expense-app-vpc` |
| Health check path | `/` |
| Success codes | 200 |

Targets are registered automatically by the Auto Scaling group.

<p align="center">
  <img src="docs/images/app/targergroup.png" alt="The web target group and its health check settings" width="800">
</p>
<p align="center"><em>Figure 23: The target group</em></p>

### 4. External load balancer

| Setting | Value |
|---|---|
| Name | `expense-app-external-lb` |
| Type | Application Load Balancer |
| Scheme | Internet-facing |
| VPC | `expense-app-vpc` |
| Subnets | `expense-app-web-1` and `expense-app-web-2` (public) |
| Security group | External load balancer security group (HTTP 80 from the internet) |
| Listener | HTTP **80** forwarding to `expense-app-web-tg` |

<p align="center">
  <img src="docs/images/app/loadbalancer.png" alt="The external load balancer and its listener" width="800">
</p>
<p align="center"><em>Figure 24: The external load balancer</em></p>

### 5. Auto Scaling group

| Setting | Value |
|---|---|
| Name | `expense-app-web-asg` |
| Launch template | `expense-app-web-lt` |
| VPC and subnets | `expense-app-vpc`, `expense-app-web-1` and `expense-app-web-2` |
| Load balancing | Attach to `expense-app-web-tg` |
| Health checks | Turn on Elastic Load Balancing health checks |
| Desired, minimum, maximum capacity | 2, 2, 3 |

Instances are spread over both Availability Zones, and an unhealthy instance is replaced automatically.

<p align="center">
  <img src="docs/images/app/autoscaling.png" alt="The web Auto Scaling group with two healthy instances" width="800">
</p>
<p align="center"><em>Figure 25: The Auto Scaling group</em></p>

### Check

Both targets in `expense-app-web-tg` should show **Healthy**.

<p align="center">
  <img src="docs/images/web/healthy.png" alt="Both web targets healthy" width="800">
</p>
<p align="center"><em>Figure 26: Healthy targets</em></p>

Then open the external load balancer's DNS name in a browser. The app loads and its data comes from the database through every tier.

<p align="center">
  <img src="docs/images/web/healthy.png" alt="The expense tracker open in a browser through the load balancer" width="800">
</p>
<p align="center"><em>Figure 27: The app through the load balancer</em></p>

## Step 8: Notifications (SNS)

Amazon SNS sends an email whenever an Auto Scaling group launches, terminates or fails to start an instance, so scaling activity and problems are noticed right away.

```
Auto Scaling group -> SNS topic -> Email (Gmail)
```

### SNS topics

One topic per Auto Scaling group, each with an email subscription.

| Topic | Auto Scaling group | Protocol | Endpoint |
|---|---|---|---|
| `expense-app-web-notifications` | `expense-app-web-asg` | Email | Gmail address |
| `expense-app-app-notifications` | `expense-app-app-asg` | Email | Gmail address |

A subscription starts as **Pending confirmation**. Open the confirmation email from AWS and click **Confirm subscription**. After that its status changes to **Confirmed**.

<p align="center">
  <img src="docs/images/sns/topics.png" alt="The two SNS topics with confirmed email subscriptions" width="800">
</p>
<p align="center"><em>Figure 29: The SNS topics</em></p>

### Auto Scaling notifications

Each Auto Scaling group sends these events to its topic.

| Event | Meaning |
|---|---|
| Launch | An instance was started |
| Terminate | An instance was stopped |
| Fail to launch | An instance could not be started |
| Fail to terminate | An instance could not be stopped |

### Email received

When an instance is launched or terminated, a message arrives in Gmail with the group name, the instance ID and the reason for the change.

<p align="center">
  <img src="docs/images/sns/gmail.png" alt="A notification email from the Auto Scaling group received in Gmail" width="800">
</p>
<p align="center"><em>Figure 31: A notification in Gmail</em></p>

## Final result

The application is running across both tiers and both Availability Zones, and users reach it through the external load balancer.

### Running instances

Four instances serve the application, two per tier, one in each Availability Zone.

| Tier | Auto Scaling group | Instances | Availability Zones |
|---|---|---|---|
| Web | `expense-app-web-asg` | 2 | us-east-1a, us-east-1b |
| App | `expense-app-app-asg` | 2 | us-east-1a, us-east-1b |

The two test servers were only used to build the images, so they are stopped or terminated.

<p align="center">
  <img src="docs/images/finalresult/allinstances.png" alt="Four EC2 instances in the running state, two web and two app" width="800">
</p>
<p align="center"><em>Figure 29: The four running instances</em></p>

### External load balancer

The external load balancer is active and reachable from the internet. Opening its DNS name in a browser loads the app, and the data comes from Aurora through the web, internal load balancer and app tiers.

<p align="center">
  <img src="docs/images/finalresult/website.png" alt="The expense tracker opened in a browser through the external load balancer DNS name" width="800">
</p>
<p align="center"><em>Figure 30: The app through the external load balancer</em></p>