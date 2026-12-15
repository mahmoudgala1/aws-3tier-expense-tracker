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