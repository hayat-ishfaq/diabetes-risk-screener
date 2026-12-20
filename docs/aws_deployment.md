# AWS EC2 deployment runbook

Do not provision until the instance type, cost and demo availability window are agreed. Use synthetic data only. Keep keys and `.env` out of Git and out of screenshots.

## 1. Instance
- Amazon Linux 2023 (x86_64; login user `ec2-user`). Ubuntu 24.04 also works with `apt` and the `get.docker.com` script. Suggested minimum: 2 vCPU and 4 GiB RAM (the model bundle plus the three containers), 20 GiB storage. Record region, instance type, CPU, RAM, storage and OS in the report.
- Security group: SSH (22) only from the administrator's IP; HTTP (80) and, if used, HTTPS (443) from anywhere. Nothing else. Flask, PHP and SQLite are never published. Capture a screenshot of the inbound rules.

## 2. Install Docker (Amazon Linux 2023)
```bash
sudo dnf install -y docker git bc python3.12 python3.12-pip
sudo systemctl enable --now docker
sudo usermod -aG docker ec2-user && newgrp docker
sudo mkdir -p /usr/local/lib/docker/cli-plugins
sudo curl -SL https://github.com/docker/compose/releases/latest/download/docker-compose-linux-x86_64 -o /usr/local/lib/docker/cli-plugins/docker-compose
sudo chmod +x /usr/local/lib/docker/cli-plugins/docker-compose
docker compose version
cat /etc/os-release | head -3
```
Do not use `get.docker.com` on Amazon Linux.

## 3. Deploy the E2E-approved release
```bash
git clone --branch main https://github.com/hayat-ishfaq/diabetes-risk-screener.git
cd diabetes-risk-screener
git rev-parse HEAD | tee release_commit.txt
cp .env.example .env
sed -i 's/^WEB_PORT=.*/WEB_PORT=80/' .env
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
On the host: `python3.12 -m pip install --user ansible-core docker && export PATH=$HOME/.local/bin:$PATH && ansible-galaxy collection install community.docker community.general`. Check names with `docker compose ps` and edit `ansible/inventory.ini`, then run `ansible-playbook -i ansible/inventory.ini ansible/install_monitoring.yml` twice and save both recaps. The second must show `changed=0`. Re-run after any container is recreated.
