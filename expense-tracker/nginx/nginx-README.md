# Nginx for the web EC2 instance

Nginx listens on port 80 and forwards requests:

- `/api/...` to the Go API on the backend instance (port 8080)
- everything else to Next.js on the same instance (port 3000)

## Before you start (Ubuntu 24.04)
- Next.js is running: `npm run build`, then `npm start -- -H 127.0.0.1`
- The backend security group allows port 8080 from the web security group.
- The web security group allows port 80 from your IP only (the app has no login).

## Install
Run from the `nginx` folder:

    sudo apt update && sudo apt install -y nginx
    sudo cp expense-app.conf /etc/nginx/sites-available/expense-app
    sudo sed -i 's/BACKEND_PRIVATE_IP/10.0.2.10/' /etc/nginx/sites-available/expense-app

Replace `10.0.2.10` with your backend's private IP.

    sudo ln -s /etc/nginx/sites-available/expense-app /etc/nginx/sites-enabled/
    sudo rm -f /etc/nginx/sites-enabled/default
    sudo nginx -t
    sudo systemctl enable --now nginx
    sudo systemctl reload nginx

## Test
    curl -I http://localhost/
    curl http://localhost/api/health

The second command should print `ok`. Then open `http://WEB_PUBLIC_IP` in your browser.

## Problems
| What you see | Check |
|---|---|
| 502 on the page | Next.js is not running on port 3000 |
| 502 or 504 on `/api` | Backend service, private IP, security group |
| 503 from `/api/health` | The API can't reach Aurora |

Logs: `sudo tail -f /var/log/nginx/error.log`

## HTTPS
This config is HTTP only, so traffic is not encrypted. For HTTPS, use a domain with Certbot, or put an Application Load Balancer with an ACM certificate in front.
