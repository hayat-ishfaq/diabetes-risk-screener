# EC2 instance record

Launched 21 December 2026 from the console (screenshots in [docs/evidence](evidence/)):

| Item | Value | Evidence |
| --- | --- | --- |
| Instance ID | i-09bdbb2195d3dbcb8 | [launch success](evidence/aws_6_launch_success.png) |
| Name | diabetes-screener | [launch form](evidence/aws_1_launch_ami_name.png) |
| OS image | Amazon Linux 2023 (AMI 2023.12.20261219.0, kernel 6.18, x86_64), login user `ec2-user` | [AMI](evidence/aws_1_launch_ami_name.png) |
| Instance type | t3.medium: 2 vCPU, 4 GiB RAM, about 0.0528 USD per hour (Linux on-demand, as shown in the console) | [instance type](evidence/aws_2_instance_type_keypair.png) |
| Storage | 20 GiB gp3 root volume, 3000 IOPS, not encrypted | [storage](evidence/aws_4_inbound_rules_storage.png) |
| Network | Default VPC 172.31.0.0/16, public IPv4 auto-assigned | [network](evidence/aws_3_network_ssh_rule.png) |
| Security group | New group `launch-wizard-1`. Inbound: SSH 22 from the administrator's single IP only (redacted in the screenshots); HTTP 80 from 0.0.0.0/0. Nothing else is open, so Flask, PHP and SQLite stay private. | [rules](evidence/aws_4_inbound_rules_storage.png) |
| Key pair | diabetes-screener-key (private key kept off Git) | [key pair](evidence/aws_2_instance_type_keypair.png) |

| Region | ap-southeast-2 (Asia Pacific, Sydney), availability zone ap-southeast-2b | instance details screenshot |
| Public address | http://54.252.44.38/ (DNS ec2-54-252-44-38.ap-southeast-2.compute.amazonaws.com) | |
| Deployed commit | `91128fd` on `main` (measurements were taken on `11a6e9f`, the earlier feature-branch build) | [release_commit](evidence/aws_compose_ps.txt) |

## Deployment results (21 December 2026)
- Docker 25.0.18, Compose v5.8.1 and buildx 0.30.1 were installed on the host. Amazon Linux needed the buildx plugin because Compose requires buildx 0.17 or later.
- Images: screener-ml v1.0.0 (795 MB), screener-api v1.0.0 (510 MB), screener-web v1.0.0 (48.6 MB): [image tags](evidence/aws_image_tags.txt). All three services healthy: [compose ps](evidence/aws_compose_ps.txt).
- Measurements on this instance ([raw CSV](evidence/aws_measurements.csv); seconds; one cold build, 30 prediction trials of the synthetic test payload through the public path on the host itself): build and start 104.7 s; healthy 1.0 s after `up` returned (Compose already waits for health checks); prediction latency median 0.392 s, minimum 0.389 s, maximum 1.014 s.
- External check from another network (this development PC): [22 of 22 API checks pass](evidence/aws_external_api_check.txt) and both Playwright browser tests pass against the public address ([screenshot](evidence/aws_live_ui_saved_screening.png)). A [manual browser capture](evidence/aws_live_browser_address_bar.png) shows the address bar (`54.252.44.38`, marked Not secure because the site is HTTP) with the API status pill reading Connected (2.0-calibrated). It shows the landing page, not a saved screening; the saved-screening flow is in the headless screenshot above.
- Persistence: [records and logins survive `docker compose restart`](evidence/aws_restart_persistence.txt).

Without HTTPS the session cookie is sent in clear text over port 80, so use only synthetic accounts and data.
Stop or terminate the instance after evaluation to avoid charges.
