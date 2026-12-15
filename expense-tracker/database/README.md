# Database

MySQL-compatible database (Amazon RDS / Aurora MySQL) used by the expense tracker API.

```
database/
├── schema.sql    # creates the database and tables
└── README.md     # this file
```

## Schema

`schema.sql` creates:

- Database: `expenses_db` (`utf8mb4`)
- Table: `expenses`

| Column        | Type            | Notes                              |
| ------------- | --------------- | ---------------------------------- |
| `id`          | BIGINT UNSIGNED | Primary key, auto increment        |
| `description` | VARCHAR(120)    | Optional, defaults to empty string |
| `amount`      | DECIMAL(10,2)   | Required, must be greater than 0   |
| `category`    | VARCHAR(50)     | Required                           |
| `spent_on`    | DATE            | Required, indexed (`idx_spent_on`) |
| `created_at`  | TIMESTAMP       | Defaults to current time           |

The script uses `IF NOT EXISTS`, so running it again will not delete or change existing data.

## Prerequisites

- An RDS / Aurora MySQL instance and its **endpoint** (RDS console, **Connectivity & security**)
- The master username and password
- A machine in the same VPC with the MySQL client installed (for example, an EC2 instance)
- The database security group must allow **port 3306** from the security group of that machine

Install the client on Amazon Linux 2023:

```bash
sudo dnf install -y mariadb105
```

## Connect to the database

Replace the placeholders with your values. Use `-p` with no password after it, and you will be prompted.

```bash
mysql -h <DB_ENDPOINT> -P 3306 -u <DB_USER> -p
```

Do not put the password in the command. It would be saved in your shell history.

### Connect with TLS (recommended)

Download the RDS CA bundle:

```bash
curl -fsSL -o global-bundle.pem https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem
```

Then connect:

```bash
mysql -h <DB_ENDPOINT> -P 3306 -u <DB_USER> -p \
  --ssl-ca=global-bundle.pem --ssl-verify-server-cert
```

The same file can be used by the API through the `DB_CA` variable (see `backend/.env.example`).

### Aurora endpoints

If you use Aurora, connect to the **cluster (writer) endpoint**, which contains `.cluster-`. It always points to the current writer, even after a failover. The reader endpoint (`.cluster-ro-`) is read-only and cannot run the schema.

## Apply the schema

Run this **once**, from one machine. Do not put it in the Auto Scaling user data, or every new instance will run it again.

If the file is in S3:

```bash
aws s3 cp s3://<BUCKET>/<PATH>/database/schema.sql .
```

Apply it:

```bash
mysql -h <DB_ENDPOINT> -P 3306 -u <DB_USER> -p < schema.sql
```

Do not pass a database name here. The script creates `expenses_db` itself and then switches to it.

## Verify

```bash
mysql -h <DB_ENDPOINT> -u <DB_USER> -p -e "USE expenses_db; SHOW TABLES; DESCRIBE expenses;"
```

You should see the `expenses` table with the columns listed above.

Optional test row:

```sql
INSERT INTO expenses (description, amount, category, spent_on)
VALUES ('Coffee', 3.50, 'Food', CURDATE());

SELECT * FROM expenses;
```

## Connect the API

The Go API reads these variables (see `backend/.env.example`):

```
DB_HOST=<DB_ENDPOINT>:3306
DB_USER=<DB_USER>
DB_PASSWORD=<DB_PASSWORD>
DB_NAME=expenses_db
```

`DB_HOST` must include the port. `DB_NAME` must match the database created by `schema.sql`.

Check the connection through the API health endpoint, which pings the database:

```bash
curl -i http://localhost:8080/api/health
```

`200 ok` means the API can reach the database. `503 database unavailable` means it cannot.
