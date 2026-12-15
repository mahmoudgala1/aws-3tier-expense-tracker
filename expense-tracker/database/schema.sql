CREATE DATABASE IF NOT EXISTS expenses_db CHARACTER SET utf8mb4;
USE expenses_db;

CREATE TABLE IF NOT EXISTS expenses (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  description VARCHAR(120)  NOT NULL DEFAULT '',
  amount      DECIMAL(10,2) NOT NULL CHECK (amount > 0),
  category    VARCHAR(50)   NOT NULL,
  spent_on    DATE          NOT NULL,
  created_at  TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_spent_on (spent_on)
);
