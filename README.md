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