# AWS EC2 deployment runbook

Do not provision until the instance type, cost and demo availability window are agreed. Use synthetic data only. Keep keys and `.env` out of Git and out of screenshots.

## 1. Instance
- Ubuntu 24.04 LTS (or Amazon Linux 2023). Suggested minimum: 2 vCPU and 4 GiB RAM (the model bundle plus the three containers), 20 GiB storage. Record region, instance type, CPU, RAM, storage and OS in the report.
- Security group: SSH (22) only from the administrator's IP; HTTP (80) and, if used, HTTPS (443) from anywhere. Nothing else. Flask, PHP and SQLite are never published. Capture a screenshot of the inbound rules.

## 2. Install Docker
```bash
sudo apt-get update && sudo apt-get install -y ca-certificates curl git bc python3
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker "$USER" && newgrp docker
docker compose version
```

## 3. Deploy the E2E-approved release
```bash
git clone --branch main https://github.com/hayat-ishfaq/diabetes-risk-screener.git
cd diabetes-risk-screener
git rev-parse HEAD > release_commit.txt
cp .env.example .env     # set WEB_PORT=80; set COOKIE_SECURE=1 only once HTTPS terminates in front of Nginx
docker compose config --quiet
scripts/measure_deployment.sh http://127.0.0.1:80 30
docker compose ps | tee docs/evidence/aws_compose_ps.txt
docker image ls | grep screener | tee docs/evidence/aws_image_tags.txt
```
HTTPS is needed for secure sign-in outside a demo: terminate TLS in front of `web` (for example Caddy or an AWS load balancer with a certificate) and then set `COOKIE_SECURE=1`. Without HTTPS the session cookie travels in clear text, so state this limit in the report.

## 4. External checks (from another network)
Open `http://<public-ip-or-dns>/`, register, run the sample assessment, open the saved record, and capture the browser with the address bar visible. Also `python e2e/api_check.py http://<public-ip-or-dns>` and save its output.

## 5. Persistence
`docker compose restart` then sign in again and confirm history is still present. Save the output.

## 6. Ansible
On the host: `pip install ansible && ansible-galaxy collection install community.docker community.general`. Check names with `docker compose ps` and edit `ansible/inventory.ini`, then run `ansible-playbook -i ansible/inventory.ini ansible/install_monitoring.yml` twice and save both recaps. The second must show `changed=0`. Re-run after any container is recreated.
