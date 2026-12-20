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

Region and public address: *to be added.* Without HTTPS the session cookie is sent in clear text over port 80, so use only synthetic accounts and data.
Stop or terminate the instance after evaluation to avoid charges.
