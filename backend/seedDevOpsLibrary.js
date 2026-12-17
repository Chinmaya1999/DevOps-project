// Adds the documentation library. Safe to re-run: it only inserts titles that do not exist yet
// and never edits or deletes anything (so changes made in the admin dashboard are kept).
// Usage: node seedDevOpsLibrary.js
require('dotenv').config();
const mongoose = require('mongoose');
const DevOpsDoc = require('./models/DevOpsDoc');

const code = (s) => '```bash\n' + s.trim() + '\n```';

// sections: [heading, explanation, commands]
const guide = (technology, category, difficulty, estimatedTime, title, description, sections) => ({
  technology, category, difficulty, estimatedTime, title, description,
  tags: [technology.toLowerCase(), category, difficulty],
  content: [`# ${title}`, description, ...sections.map(([h, text, cmd]) => `## ${h}\n${text}${cmd ? '\n' + code(cmd) : ''}`)].join('\n\n'),
});

const fix = (technology, category, difficulty, severity, errorType, title, symptoms, rootCause, check, solve, prevent) => ({
  technology, category, difficulty, severity, errorType, title, symptoms, rootCause,
  isErrorDoc: true, estimatedTime: '20 minutes', description: rootCause, solution: solve[0],
  tags: [technology.toLowerCase(), 'troubleshooting'],
  content: [
    `# ${title}`,
    `## Symptoms\n${symptoms.map((s) => `- ${s}`).join('\n')}`,
    `## Root cause\n${rootCause}`,
    `## Step 1: Diagnose\n${code(check)}`,
    `## Step 2: Fix\n${solve[0]}\n${code(solve[1])}`,
    `## Prevention\n${prevent.map((s) => `- ${s}`).join('\n')}`,
  ].join('\n\n'),
});

const docs = [
  // ---------- Linux ----------
  guide('Linux', 'linux', 'beginner', '30 minutes', 'Linux Command Line Basics', 'Move around the filesystem and work with files.', [
    ['Where am I?', 'Print the current folder, list its contents and move between folders.', 'pwd\nls -la\ncd /var/log\ncd ~'],
    ['Files and folders', 'Create, copy, move and delete. Deleted files do not go to a trash can.', 'mkdir -p project/logs\ntouch project/app.log\ncp project/app.log project/app.bak\nmv project/app.bak /tmp/\nrm /tmp/app.bak'],
    ['Reading and searching', 'Follow logs live and search inside files.', 'less /etc/os-release\ntail -f /var/log/syslog\ngrep -rn "error" /var/log 2>/dev/null\nfind /etc -name "*.conf"'],
    ['Getting help', 'Every command has documentation.', 'man ls\nls --help'],
  ]),
  guide('Linux', 'linux', 'beginner', '30 minutes', 'Linux Users and File Permissions', 'Understand owners, groups, chmod, chown and sudo.', [
    ['Read permissions', 'In -rwxr-x--- the three groups are owner, group and others. r is 4, w is 2, x is 1.', 'ls -l\nid'],
    ['Change permissions', 'Give only the access that is needed. Avoid chmod 777.', 'chmod 750 deploy.sh\nchmod 600 ~/.ssh/id_ed25519\nsudo chown -R appuser:appgroup /opt/app'],
    ['Manage users', 'Create a user and add it to a group.', 'sudo useradd -m -s /bin/bash deploy\nsudo passwd deploy\nsudo usermod -aG sudo deploy'],
  ]),
  guide('Linux', 'linux', 'intermediate', '45 minutes', 'Processes, Services and Logs with systemd', 'Find processes and manage services on a server.', [
    ['Processes', 'Find what is running and stop it politely first.', 'ps aux --sort=-%cpu | head\ntop\nkill <PID>\nkill -9 <PID>   # only if the process ignores the first signal'],
    ['Services', 'Control and inspect systemd services.', 'systemctl status nginx\nsudo systemctl restart nginx\nsudo systemctl enable --now nginx\nsystemctl --failed'],
    ['Logs', 'journalctl reads the system journal.', 'journalctl -u nginx --since "1 hour ago"\njournalctl -p err -b\njournalctl -f'],
  ]),
  guide('Linux', 'linux', 'intermediate', '1 hour', 'Bash Scripting for Daily Automation', 'Write safe scripts and schedule them with cron.', [
    ['A safe script', 'set -euo pipefail stops the script on errors and unset variables.', '#!/usr/bin/env bash\nset -euo pipefail\nsrc="${1:?usage: backup.sh <dir>}"\nout="/var/backups/$(basename "$src")-$(date +%F).tar.gz"\ntar -czf "$out" "$src"\necho "created $out"'],
    ['Schedule it', 'This crontab line runs the script every day at 02:00.', 'crontab -e\n0 2 * * * /opt/scripts/backup.sh /opt/app >> /var/log/backup.log 2>&1'],
  ]),
  guide('Linux', 'linux', 'advanced', '1 hour', 'Linux Performance Analysis', 'Find whether CPU, memory, disk or network is the bottleneck.', [
    ['First look', 'Load higher than the number of CPUs means work is waiting.', 'uptime\nnproc\nfree -h\ndmesg -T | tail'],
    ['CPU and memory', 'In vmstat, watch r (waiting tasks) and si/so (swapping). The sysstat package provides mpstat, pidstat and iostat.', 'vmstat 1 5\nmpstat -P ALL 1 3\npidstat 1 3'],
    ['Disk and network', 'High await in iostat points to slow storage.', 'iostat -xz 1 3\nss -s\nsar -n DEV 1 3'],
  ]),
  // ---------- Cloud ----------
  guide('Cloud', 'cloud', 'beginner', '30 minutes', 'Cloud Computing Fundamentals', 'Service models, regions, availability zones and shared responsibility.', [
    ['Service models', 'IaaS gives you virtual machines, PaaS runs your code for you, and SaaS is a finished application.'],
    ['Regions and zones', 'A region is a geographic area. It contains availability zones, which are separate data centres. Run important apps in at least two zones.'],
    ['Shared responsibility', 'The provider secures the hardware and data centres. You secure your accounts, data, network rules and, on virtual machines, the operating system.'],
    ['Control costs', 'Set a budget alert on the first day and delete resources you no longer use.'],
  ]),
  guide('AWS', 'cloud', 'beginner', '45 minutes', 'AWS Core Services for Beginners', 'IAM, EC2, S3 and VPC with the AWS CLI.', [
    ['Set up safely', 'Turn on MFA for the root account and do daily work with a separate identity. Prefer temporary credentials over long-lived keys.', 'aws configure sso\naws sts get-caller-identity'],
    ['Compute and storage', 'EC2 is virtual machines and S3 is object storage.', 'aws ec2 describe-instances --output table\naws s3 ls\naws s3 cp report.txt s3://my-bucket/reports/'],
    ['Networking', 'A VPC is your private network. Security groups are its firewalls. Never open SSH to 0.0.0.0/0.', 'aws ec2 describe-vpcs\naws ec2 describe-security-groups'],
  ]),
  guide('AWS', 'cloud', 'intermediate', '1 hour', 'Designing a Highly Available Web App on AWS', 'Load balancer, auto scaling and a Multi-AZ database.', [
    ['Layout', 'Put an Application Load Balancer in public subnets, application instances in private subnets across two or more zones, and a Multi-AZ RDS database in separate private subnets.'],
    ['Scaling', 'An Auto Scaling group replaces unhealthy instances and follows demand.', 'aws autoscaling describe-auto-scaling-groups\naws elbv2 describe-target-health --target-group-arn <arn>'],
    ['Checklist', 'Health checks on a real endpoint, backups that you have test-restored, alarms on errors and latency, and secrets kept in Secrets Manager.'],
  ]),
  guide('Cloud', 'cloud', 'advanced', '1 hour', 'Cloud Security and Cost Optimization', 'Least privilege, encryption, auditing and right-sizing.', [
    ['Identity', 'Give roles only the actions and resources they need, and remove unused access regularly.', 'aws iam generate-credential-report\naws iam get-credential-report'],
    ['Data and audit', 'Encrypt storage, block public bucket access and keep audit logs on.', 'aws s3api get-public-access-block --bucket my-bucket\naws cloudtrail describe-trails'],
    ['Cost', 'Tag resources by owner, right-size from real metrics, use commitments for steady load and delete unattached volumes.', 'aws ec2 describe-volumes --filters Name=status,Values=available'],
  ]),
  // ---------- DevOps ----------
  guide('DevOps', 'other', 'beginner', '20 minutes', 'What is DevOps and Where to Start', 'The DevOps cycle and a learning path from beginner to advanced.', [
    ['The cycle', 'Plan, code, build, test, release, deploy, operate and monitor, with feedback going back into planning.'],
    ['Learning order', '- Linux and networking\n- Git\n- A scripting language\n- Docker\n- CI/CD\n- One cloud provider\n- Infrastructure as Code\n- Kubernetes\n- Monitoring and security'],
    ['Measure progress', 'Track deployment frequency, lead time for changes, change failure rate and time to restore service.'],
  ]),
  guide('Git', 'cicd', 'beginner', '30 minutes', 'Git Daily Workflow', 'Branches, commits, pull requests and safe undo.', [
    ['Start work', 'Create a branch for each change.', 'git switch main\ngit pull\ngit switch -c feature/login-fix'],
    ['Save and share', 'Review what you stage before committing. Never commit .env files or keys.', 'git status\ngit diff\ngit add -p\ngit commit -m "Fix login redirect"\ngit push -u origin feature/login-fix'],
    ['Undo safely', 'revert adds a new commit, so it is safe on shared branches.', 'git restore --staged <file>\ngit revert <commit>\ngit stash'],
  ]),
  guide('GitHub Actions', 'cicd', 'intermediate', '45 minutes', 'CI Pipeline with GitHub Actions', 'Test every push automatically.', [
    ['Workflow file', 'Save this as .github/workflows/ci.yml.', 'name: ci\non: [push, pull_request]\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - uses: actions/setup-node@v4\n        with:\n          node-version: 22\n          cache: npm\n      - run: npm ci\n      - run: npm test'],
    ['Good practice', 'Keep secrets in repository secrets, give the token the minimum permissions and require the check before merging.'],
  ]),
  guide('Terraform', 'iac', 'intermediate', '1 hour', 'Infrastructure as Code with Terraform', 'Plan, apply and share state safely.', [
    ['Workflow', 'Read every plan before you apply it.', 'terraform init\nterraform fmt\nterraform validate\nterraform plan -out=tfplan\nterraform apply tfplan'],
    ['Remote state', 'Store state remotely with locking and encryption. State can contain secrets, so never commit it.', 'terraform {\n  backend "s3" {\n    bucket       = "my-tf-state"\n    key          = "prod/app.tfstate"\n    region       = "ap-south-1"\n    encrypt      = true\n    use_lockfile = true\n  }\n}'],
  ]),
  guide('Kubernetes', 'orchestration', 'advanced', '1 hour', 'Production Kubernetes Checklist', 'Resources, health probes, rollouts and access control.', [
    ['Workload settings', 'Set requests and limits, plus readiness and liveness probes, on every container.', 'resources:\n  requests: { cpu: 100m, memory: 128Mi }\n  limits: { memory: 256Mi }\nreadinessProbe:\n  httpGet: { path: /healthz, port: 8080 }'],
    ['Rollouts', 'Watch each release and know how to go back.', 'kubectl rollout status deploy/app\nkubectl rollout history deploy/app\nkubectl rollout undo deploy/app'],
    ['Access', 'Use RBAC with least privilege and network policies between namespaces.', 'kubectl auth can-i --list'],
  ]),
  guide('Monitoring', 'monitoring', 'advanced', '45 minutes', 'Monitoring and Incident Response', 'Golden signals, useful alerts and what to do during an incident.', [
    ['Golden signals', 'Watch latency, traffic, errors and saturation for every service.'],
    ['Alerts', 'Alert on what users feel, and give each alert a runbook.', 'sum(rate(http_requests_total{status=~"5.."}[5m])) / sum(rate(http_requests_total[5m])) > 0.05'],
    ['During an incident', '- Name one person to lead\n- Restore service first, for example by rolling back\n- Keep a timeline\n- Write a blameless review afterwards'],
  ]),
  // ---------- Day-to-day troubleshooting ----------
  fix('Linux', 'linux', 'beginner', 'high', 'runtime', 'Disk Full: No Space Left on Device',
    ['Writes fail with "No space left on device"', 'Services crash or will not start'], 'A filesystem has run out of space or inodes, often because of growing logs or old images.',
    'df -h\ndf -i\nsudo du -xh / --max-depth=1 2>/dev/null | sort -h\nsudo lsof +L1   # deleted files still held open',
    ['Find the largest folder, then remove only what you have checked. Restart the service holding a deleted file.', 'sudo journalctl --vacuum-size=500M\nsudo apt clean\ndocker system df'], ['Set up log rotation', 'Alert at 80 percent disk use']),
  fix('Linux', 'linux', 'intermediate', 'high', 'performance', 'High CPU Usage or High Load on a Server',
    ['Slow responses and SSH lag', 'Load average far above the CPU count'], 'A busy or stuck process, too much traffic, or tasks waiting on slow disk.',
    'uptime\ntop -o %CPU\nps aux --sort=-%cpu | head\nvmstat 1 5',
    ['Identify the process and check its logs before restarting it. A high wa value means the disk is the problem.', 'sudo systemctl restart <service>\nsudo renice 10 -p <PID>'], ['Alert on load', 'Set CPU limits for batch jobs']),
  fix('Linux', 'linux', 'beginner', 'medium', 'security', 'SSH: Permission Denied (publickey)',
    ['ssh fails with "Permission denied (publickey)"'], 'Wrong user or key, the public key missing on the server, or file permissions that are too open.',
    'ssh -vvv user@host\nsudo journalctl -u ssh -n 50   # on the server',
    ['Use the right user and key and correct the permissions.', 'ssh -i ~/.ssh/id_ed25519 user@host\nchmod 700 ~/.ssh\nchmod 600 ~/.ssh/authorized_keys'], ['Keep a second admin access path', 'Manage keys centrally']),
  fix('Linux', 'linux', 'beginner', 'medium', 'configuration', 'Port Already in Use (EADDRINUSE)',
    ['Application fails to start with "address already in use"'], 'Another process is already listening on the port.',
    'sudo ss -ltnp | grep :8080\nsudo lsof -i :8080',
    ['Stop the other process if it is safe to, or choose another port.', 'sudo systemctl stop <service>\nkill <PID>'], ['Document which service uses which port']),
  fix('Linux', 'linux', 'intermediate', 'high', 'runtime', 'Service Fails to Start in systemd',
    ['systemctl status shows failed', 'Service keeps restarting'], 'A configuration error, missing file, wrong permission or wrong ExecStart path.',
    'systemctl status <service>\njournalctl -u <service> -n 100 --no-pager\nsystemd-analyze verify /etc/systemd/system/<service>.service',
    ['Fix the first error in the log, then reload and restart.', 'sudo systemctl daemon-reload\nsudo systemctl restart <service>'], ['Test configuration before restarting']),
  fix('Networking', 'linux', 'beginner', 'high', 'network', 'DNS Resolution Failure',
    ['"Could not resolve host" or "Temporary failure in name resolution"'], 'Wrong DNS records or resolver settings, or DNS traffic blocked.',
    'ping -c 3 1.1.1.1\ndig example.com\ndig @1.1.1.1 example.com\nresolvectl status',
    ['If a public resolver works but yours does not, correct the resolver settings. Otherwise check the DNS record.', 'sudo systemctl restart systemd-resolved\nresolvectl flush-caches'], ['Monitor important records', 'Lower TTL before a planned change']),
  fix('SSL', 'security', 'intermediate', 'critical', 'security', 'TLS Certificate Expired',
    ['Browser shows a certificate warning', 'curl reports "certificate has expired"'], 'The certificate was not renewed, or the server was not reloaded after renewal.',
    'echo | openssl s_client -connect example.com:443 -servername example.com 2>/dev/null | openssl x509 -noout -dates\nsudo certbot certificates',
    ['Renew the certificate and reload the web server.', 'sudo certbot renew\nsudo systemctl reload nginx'], ['Automate renewal', 'Alert 21 days before expiry']),
  fix('Cloud', 'cloud', 'beginner', 'high', 'network', 'Cloud Server Not Reachable',
    ['Connection to the public IP times out'], 'A security group, network ACL, route, host firewall or stopped instance is blocking the path.',
    'aws ec2 describe-instance-status --instance-ids <id>\naws ec2 describe-security-groups --group-ids <sg>\nnc -vz <ip> 443\nsudo ufw status',
    ['A timeout usually means a firewall or route. "Connection refused" means the service is not listening. Open only the port and source you need.', 'aws ec2 authorize-security-group-ingress --group-id <sg> --protocol tcp --port 443 --cidr 0.0.0.0/0'], ['Define firewall rules in code']),
  fix('AWS', 'cloud', 'intermediate', 'critical', 'security', 'Unexpected Cloud Bill or Leaked Access Key',
    ['Sudden cost increase', 'Resources nobody recognises'], 'Forgotten resources, or an exposed access key being misused.',
    'aws iam list-access-keys --user-name <user>\naws cloudtrail lookup-events --lookup-attributes AttributeKey=AccessKeyId,AttributeValue=<key-id>',
    ['Deactivate a suspect key at once, then review every region and contact provider support.', 'aws iam update-access-key --user-name <user> --access-key-id <key-id> --status Inactive'], ['Use temporary credentials', 'Set budget alerts', 'Scan repositories for secrets']),
  fix('CI/CD', 'cicd', 'intermediate', 'medium', 'deployment', 'Pipeline Passes Locally but Fails in CI',
    ['Build or tests fail only on the CI runner'], 'Different runtime version, missing environment variable, uncommitted file or a case-sensitive file name.',
    'node -v\ngit status\ngit clean -ndX   # preview ignored files that CI will not have\nnpm ci && npm test',
    ['Pin the same runtime version and add the missing variables as CI secrets.', 'echo "22" > .nvmrc\nnpm ci'], ['Use lock files', 'Build in the same container image locally and in CI']),
  fix('Deployment', 'other', 'advanced', 'critical', 'deployment', 'Errors Right After a New Release',
    ['Error rate rises after deployment', 'Health checks fail'], 'A defect or configuration change in the new version.',
    'kubectl rollout history deploy/app\nkubectl logs deploy/app --since=10m\nkubectl describe deploy/app',
    ['Roll back first and investigate afterwards. Check whether database changes are backward compatible.', 'kubectl rollout undo deploy/app\nkubectl rollout status deploy/app'], ['Use canary or blue-green releases', 'Keep migrations backward compatible']),
];

(async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  const ops = docs.map((d) => ({
    updateOne: { filter: { title: d.title }, update: { $setOnInsert: new DevOpsDoc(d).toObject() }, upsert: true },
  }));
  await Promise.all(docs.map((d) => new DevOpsDoc(d).validate()));
  const res = await DevOpsDoc.bulkWrite(ops, { timestamps: false });
  console.log(`Added ${res.upsertedCount} of ${docs.length} documents; ${await DevOpsDoc.countDocuments()} in total.`);
  await mongoose.disconnect();
})().catch((e) => { console.error(e); process.exit(1); });
