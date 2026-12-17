// Server installation guides for Ubuntu. Safe to re-run: it only inserts titles that do not exist yet.
// Versions and repository addresses were checked in December 2026.
// Usage: node seedInstallGuides.js
require('dotenv').config();
const mongoose = require('mongoose');
const DevOpsDoc = require('./models/DevOpsDoc');

const block = (s) => '```bash\n' + s.trim() + '\n```';

const install = (technology, category, difficulty, estimatedTime, title, description, official, steps, verify, notes) => ({
  technology, category, difficulty, estimatedTime,
  title, description,
  tags: [technology.toLowerCase(), 'installation'],
  prerequisites: ['Ubuntu 22.04 or 24.04 server', 'A user with sudo access'],
  references: [official],
  content: [
    `# ${title}`, description,
    ...steps.map(([h, cmd], i) => `## Step ${i + 1}: ${h}\n${block(cmd)}`),
    `## Verify\n${block(verify)}`,
    `## Good to know\n${notes.map((n) => `- ${n}`).join('\n')}`,
    `## Official documentation\n${official}`,
  ].join('\n\n'),
});

const prep = 'sudo apt-get update\nsudo apt-get install -y ca-certificates curl gnupg';

const docs = [
  install('Docker', 'containerization', 'beginner', '15 minutes', 'Install Docker Engine on Ubuntu', 'Docker Engine and Docker Compose from the official Docker repository.', 'https://docs.docker.com/engine/install/ubuntu/', [
    ['Prepare', prep],
    ['Add the Docker repository', 'sudo install -m 0755 -d /etc/apt/keyrings\nsudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc\nsudo chmod a+r /etc/apt/keyrings/docker.asc\necho "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo $VERSION_CODENAME) stable" | sudo tee /etc/apt/sources.list.d/docker.list'],
    ['Install', 'sudo apt-get update\nsudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin'],
  ], 'sudo docker run hello-world\ndocker compose version', ['Adding a user to the docker group gives that user root-level access, so do it only for trusted users.', 'Published container ports can bypass ufw rules. Publish only what you need.']),

  install('Kubernetes', 'orchestration', 'advanced', '1 hour', 'Install a Kubernetes Cluster with kubeadm', 'A cluster using Kubernetes 1.38, containerd and the Flannel network. Each node needs at least 2 GB of RAM, and the control plane needs 2 CPUs.', 'https://kubernetes.io/docs/setup/production-environment/tools/kubeadm/install-kubeadm/', [
    ['Prepare every node', 'sudo swapoff -a\nsudo sed -i "/ swap / s/^/#/" /etc/fstab\nprintf "overlay\\nbr_netfilter\\n" | sudo tee /etc/modules-load.d/k8s.conf\nsudo modprobe overlay\nsudo modprobe br_netfilter\nprintf "net.ipv4.ip_forward=1\\nnet.bridge.bridge-nf-call-iptables=1\\n" | sudo tee /etc/sysctl.d/k8s.conf\nsudo sysctl --system'],
    ['Install containerd on every node', 'sudo apt-get update\nsudo apt-get install -y containerd\nsudo mkdir -p /etc/containerd\ncontainerd config default | sudo tee /etc/containerd/config.toml\nsudo sed -i "s/SystemdCgroup = false/SystemdCgroup = true/" /etc/containerd/config.toml\nsudo systemctl restart containerd'],
    ['Install kubeadm, kubelet and kubectl on every node', prep + '\nsudo mkdir -p /etc/apt/keyrings\ncurl -fsSL https://pkgs.k8s.io/core:/stable:/v1.38/deb/Release.key | sudo gpg --dearmor -o /etc/apt/keyrings/kubernetes.gpg\necho "deb [signed-by=/etc/apt/keyrings/kubernetes.gpg] https://pkgs.k8s.io/core:/stable:/v1.38/deb/ /" | sudo tee /etc/apt/sources.list.d/kubernetes.list\nsudo apt-get update\nsudo apt-get install -y kubelet kubeadm kubectl\nsudo apt-mark hold kubelet kubeadm kubectl'],
    ['Start the control plane (first node only)', 'sudo kubeadm init --pod-network-cidr=10.244.0.0/16\nmkdir -p $HOME/.kube\nsudo cp /etc/kubernetes/admin.conf $HOME/.kube/config\nsudo chown $(id -u):$(id -g) $HOME/.kube/config\nkubectl apply -f https://github.com/flannel-io/flannel/releases/latest/download/kube-flannel.yml'],
    ['Join worker nodes', '# on the control plane, print the join command\nkubeadm token create --print-join-command\n# run the printed command with sudo on each worker'],
  ], 'kubectl get nodes\nkubectl get pods -A', ['Open port 6443 to your workers and administrators only.', 'For a single-node test cluster, allow pods on the control plane: kubectl taint nodes --all node-role.kubernetes.io/control-plane-', 'Flannel does not enforce network policies. Use Calico or Cilium if you need them.']),

  install('K3s', 'orchestration', 'beginner', '10 minutes', 'Install K3s Lightweight Kubernetes', 'The quickest way to run Kubernetes on one small server.', 'https://docs.k3s.io/quick-start', [
    ['Install', 'curl -sfL https://get.k3s.io -o k3s-install.sh\nless k3s-install.sh   # read it before running\nsh k3s-install.sh'],
  ], 'sudo k3s kubectl get nodes', ['The worker join token is in /var/lib/rancher/k3s/server/node-token. Keep it secret.']),

  install('Minikube', 'orchestration', 'beginner', '15 minutes', 'Install Minikube for Learning Kubernetes', 'A local single-node cluster. Install Docker first.', 'https://minikube.sigs.k8s.io/docs/start/', [
    ['Install', 'curl -LO https://storage.googleapis.com/minikube/releases/latest/minikube-linux-amd64\nsudo install minikube-linux-amd64 /usr/local/bin/minikube'],
    ['Start as a normal user in the docker group', 'minikube start --driver=docker'],
  ], 'minikube status\nminikube kubectl -- get nodes', ['Use it for learning, not for production.']),

  install('Helm', 'orchestration', 'beginner', '5 minutes', 'Install Helm', 'The package manager for Kubernetes.', 'https://helm.sh/docs/intro/install/', [
    ['Install', 'curl -fsSL -o get_helm.sh https://raw.githubusercontent.com/helm/helm/main/scripts/get-helm-4\nchmod 700 get_helm.sh\n./get_helm.sh'],
  ], 'helm version', ['Helm uses the same cluster settings as kubectl.']),

  install('Jenkins', 'cicd', 'intermediate', '30 minutes', 'Install Jenkins LTS with Java 21', 'Jenkins from the official long-term support repository.', 'https://www.jenkins.io/doc/book/installing/linux/', [
    ['Install Java', 'sudo apt-get update\nsudo apt-get install -y fontconfig openjdk-21-jre'],
    ['Add the Jenkins repository', 'sudo mkdir -p /etc/apt/keyrings\nsudo wget -O /etc/apt/keyrings/jenkins-keyring.asc https://pkg.jenkins.io/debian-stable/jenkins.io-2026.key\necho "deb [signed-by=/etc/apt/keyrings/jenkins-keyring.asc] https://pkg.jenkins.io/debian-stable binary/" | sudo tee /etc/apt/sources.list.d/jenkins.list'],
    ['Install and start', 'sudo apt-get update\nsudo apt-get install -y jenkins\nsudo systemctl enable --now jenkins'],
    ['Unlock', 'sudo cat /var/lib/jenkins/secrets/initialAdminPassword\n# open http://SERVER_IP:8080 and enter it'],
  ], 'systemctl status jenkins', ['Allow port 8080 only from your own IP, and put HTTPS in front before real use.']),

  install('Git', 'cicd', 'beginner', '5 minutes', 'Install and Configure Git', 'Version control with an SSH key for your Git host.', 'https://git-scm.com/downloads/linux', [
    ['Install', 'sudo apt-get update\nsudo apt-get install -y git'],
    ['Configure', 'git config --global user.name "Your Name"\ngit config --global user.email "you@example.com"\nssh-keygen -t ed25519 -C "you@example.com"\ncat ~/.ssh/id_ed25519.pub'],
  ], 'git --version', ['Add only the .pub key to your Git host. Never share the private key.']),

  install('Terraform', 'iac', 'beginner', '10 minutes', 'Install Terraform', 'Terraform from the HashiCorp repository.', 'https://developer.hashicorp.com/terraform/install', [
    ['Add the repository', prep + '\ncurl -fsSL https://apt.releases.hashicorp.com/gpg | sudo gpg --dearmor -o /usr/share/keyrings/hashicorp.gpg\necho "deb [signed-by=/usr/share/keyrings/hashicorp.gpg] https://apt.releases.hashicorp.com $(. /etc/os-release && echo $VERSION_CODENAME) main" | sudo tee /etc/apt/sources.list.d/hashicorp.list'],
    ['Install', 'sudo apt-get update\nsudo apt-get install -y terraform'],
  ], 'terraform version', ['Never commit state files to Git.']),

  install('Ansible', 'iac', 'beginner', '10 minutes', 'Install Ansible', 'Agentless configuration management over SSH.', 'https://docs.ansible.com/ansible/latest/installation_guide/', [
    ['Install with pipx', 'sudo apt-get update\nsudo apt-get install -y pipx\npipx ensurepath\npipx install --include-deps ansible'],
    ['Test a host (open a new shell first)', 'printf "[web]\\nSERVER_IP ansible_user=ubuntu\\n" > hosts.ini\nansible -i hosts.ini web -m ping'],
  ], 'ansible --version', ['Install Ansible on the control machine only.']),

  install('AWS CLI', 'cloud', 'beginner', '10 minutes', 'Install the AWS CLI v2', 'Manage AWS from the terminal (x86_64 servers).', 'https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html', [
    ['Install', 'sudo apt-get update\nsudo apt-get install -y unzip curl\ncurl "https://awscli.amazonaws.com/awscli-exe-linux-x86_64.zip" -o awscliv2.zip\nunzip awscliv2.zip\nsudo ./aws/install'],
    ['Sign in', 'aws configure sso'],
  ], 'aws --version\naws sts get-caller-identity', ['On EC2, attach an IAM role instead of saving access keys. For ARM servers, use the aarch64 download.']),

  install('Azure CLI', 'cloud', 'beginner', '10 minutes', 'Install the Azure CLI', 'Manage Azure from the terminal.', 'https://learn.microsoft.com/cli/azure/install-azure-cli-linux', [
    ['Install', 'curl -sL https://aka.ms/InstallAzureCLIDeb -o azure-cli.sh\nless azure-cli.sh   # read it before running\nsudo bash azure-cli.sh'],
    ['Sign in', 'az login --use-device-code'],
  ], 'az version', ['On Azure virtual machines, prefer a managed identity.']),

  install('Google Cloud CLI', 'cloud', 'beginner', '10 minutes', 'Install the Google Cloud CLI', 'The gcloud command for Google Cloud.', 'https://cloud.google.com/sdk/docs/install', [
    ['Add the repository', prep + '\ncurl -fsSL https://packages.cloud.google.com/apt/doc/apt-key.gpg | sudo gpg --dearmor -o /usr/share/keyrings/cloud.google.gpg\necho "deb [signed-by=/usr/share/keyrings/cloud.google.gpg] https://packages.cloud.google.com/apt cloud-sdk main" | sudo tee /etc/apt/sources.list.d/google-cloud-sdk.list'],
    ['Install and sign in', 'sudo apt-get update\nsudo apt-get install -y google-cloud-cli\ngcloud init'],
  ], 'gcloud version', ['Use service accounts with minimal roles for automation.']),

  install('Nginx', 'linux', 'beginner', '20 minutes', 'Install Nginx with Free HTTPS', 'A web server and reverse proxy with a Let\'s Encrypt certificate. Point your domain to the server first.', 'https://nginx.org/en/docs/', [
    ['Install', 'sudo apt-get update\nsudo apt-get install -y nginx\nsudo systemctl enable --now nginx\nsudo ufw allow "Nginx Full"'],
    ['Set your domain', 'sudo sed -i "s/server_name _;/server_name example.com;/" /etc/nginx/sites-available/default\nsudo nginx -t\nsudo systemctl reload nginx'],
    ['Add HTTPS', 'sudo apt-get install -y certbot python3-certbot-nginx\nsudo certbot --nginx -d example.com'],
  ], 'curl -I https://example.com\nsudo certbot renew --dry-run', ['Replace example.com with your domain. Allow SSH in ufw before you enable the firewall.']),

  install('Prometheus and Grafana', 'monitoring', 'advanced', '30 minutes', 'Install Prometheus and Grafana on Kubernetes', 'Cluster monitoring with the kube-prometheus-stack chart. You need a working cluster and Helm.', 'https://github.com/prometheus-community/helm-charts', [
    ['Install the chart', 'helm repo add prometheus-community https://prometheus-community.github.io/helm-charts\nhelm repo update\nhelm install monitoring prometheus-community/kube-prometheus-stack -n monitoring --create-namespace'],
    ['Open Grafana', 'kubectl get secret -n monitoring monitoring-grafana -o jsonpath="{.data.admin-password}" | base64 -d; echo\nkubectl port-forward -n monitoring svc/monitoring-grafana 3000:80'],
  ], 'kubectl get pods -n monitoring', ['The user name is admin. Configure persistent storage before relying on the data.']),

  install('Argo CD', 'cicd', 'intermediate', '20 minutes', 'Install Argo CD for GitOps', 'Continuous delivery to Kubernetes from Git.', 'https://argo-cd.readthedocs.io/en/stable/getting_started/', [
    ['Install', 'kubectl create namespace argocd\nkubectl apply -n argocd --server-side --force-conflicts -f https://raw.githubusercontent.com/argoproj/argo-cd/stable/manifests/install.yaml'],
    ['Sign in', 'kubectl -n argocd get secret argocd-initial-admin-secret -o jsonpath="{.data.password}" | base64 -d; echo\nkubectl port-forward svc/argocd-server -n argocd 8080:443'],
  ], 'kubectl get pods -n argocd', ['The user name is admin. Change the password after the first sign-in.']),

  install('Trivy', 'security', 'intermediate', '10 minutes', 'Install the Trivy Security Scanner', 'Find vulnerabilities and misconfigurations in images and code.', 'https://trivy.dev/latest/getting-started/installation/', [
    ['Add the repository', prep + '\ncurl -fsSL https://get.trivy.dev/deb/public.key | sudo gpg --dearmor -o /usr/share/keyrings/trivy.gpg\necho "deb [signed-by=/usr/share/keyrings/trivy.gpg] https://get.trivy.dev/deb generic main" | sudo tee /etc/apt/sources.list.d/trivy.list'],
    ['Install', 'sudo apt-get update\nsudo apt-get install -y trivy'],
  ], 'trivy --version\ntrivy image nginx:stable', ['Check the official page for current releases and security notices before installing.']),
];

(async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  await Promise.all(docs.map((d) => new DevOpsDoc(d).validate()));
  const res = await DevOpsDoc.bulkWrite(docs.map((d) => ({
    updateOne: { filter: { title: d.title }, update: { $setOnInsert: new DevOpsDoc(d).toObject() }, upsert: true },
  })), { timestamps: false });
  console.log(`Added ${res.upsertedCount} of ${docs.length} guides; ${await DevOpsDoc.countDocuments()} documents in total.`);
  await mongoose.disconnect();
})().catch((e) => { console.error(e); process.exit(1); });
