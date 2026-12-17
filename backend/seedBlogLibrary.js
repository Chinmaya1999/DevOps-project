// Adds starter blog posts. Safe to re-run: it only inserts titles that do not exist yet.
// Usage: node seedBlogLibrary.js <email of the account that will own the posts>
require('dotenv').config();
const mongoose = require('mongoose');
const Blog = require('./models/Blog');
const User = require('./models/User');

const post = (title, category, tags, intro, points, close) => ({
  title,
  category,
  tags,
  excerpt: intro,
  content: `${intro}\n\n${points.map(([h, t], i) => `${i + 1}. ${h}\n${t}`).join('\n\n')}\n\n${close}`,
});

const posts = [
  post('A DevOps Roadmap You Can Actually Finish', 'DevOps', ['roadmap', 'career'],
    'Trying to learn every tool at once is the fastest way to give up. Learn in this order and build something at each step.',
    [['Foundations', 'Linux, networking and Git. Deploy a static site to a virtual machine by hand.'],
      ['Automation', 'Shell or Python, then a CI pipeline that tests and deploys that site.'],
      ['Containers', 'Package the app with Docker and run it with Docker Compose.'],
      ['Cloud and code', 'Create the server with Terraform instead of clicking in a console.'],
      ['Operate', 'Add monitoring, alerts and backups, then practise a restore.']],
    'One finished project teaches more than ten half-watched courses.'),
  post('Seven Docker Habits for Smaller, Safer Images', 'Docker', ['docker', 'security'],
    'Small images build faster, ship faster and give attackers less to work with.',
    [['Use a slim base', 'Start from a slim or distroless image where your app allows it.'],
      ['Multi-stage builds', 'Keep compilers and build tools out of the final image.'],
      ['Order layers well', 'Copy dependency files and install before copying source, so the cache is reused.'],
      ['Add .dockerignore', 'Keep .git, node_modules and .env out of the build.'],
      ['Do not run as root', 'Set a USER in the Dockerfile.'],
      ['Pin versions', 'Avoid the latest tag in production.'],
      ['Scan and rebuild', 'Scan images in CI and rebuild regularly to pick up patches.']],
    'Start with multi-stage builds. It is usually the biggest single win.'),
  post('Kubernetes: What to Check When a Pod Will Not Start', 'Kubernetes', ['kubernetes', 'troubleshooting'],
    'Most pod problems can be found with the same short routine.',
    [['Read the status', 'kubectl get pods shows Pending, ImagePullBackOff or CrashLoopBackOff.'],
      ['Describe it', 'kubectl describe pod <name> lists events such as missing memory or a wrong image name.'],
      ['Read the logs', 'kubectl logs <name> --previous shows why the last container exited.'],
      ['Check configuration', 'Look for missing ConfigMaps, Secrets and volume claims.']],
    'Events usually give the reason, so read them before changing anything.'),
  post('CI/CD Pipelines That Developers Trust', 'CI/CD', ['cicd', 'testing'],
    'A pipeline is only useful if people believe its result.',
    [['Keep it fast', 'Cache dependencies and run independent jobs in parallel.'],
      ['Fix flaky tests', 'A test that fails at random teaches people to ignore failures.'],
      ['Build once', 'Promote the same artifact from staging to production.'],
      ['Protect secrets', 'Use short-lived credentials and never print secrets in logs.'],
      ['Plan the way back', 'Every deployment needs a tested rollback.']],
    'Measure how long a change takes to reach users, then shorten the slowest step.'),
  post('Cut Your AWS Bill Without Cutting Reliability', 'AWS', ['aws', 'cost', 'cloud'],
    'Most cloud waste comes from things nobody remembers creating.',
    [['See the spend', 'Tag resources by owner and set budget alerts.'],
      ['Delete leftovers', 'Unattached volumes, old snapshots and idle load balancers.'],
      ['Right-size', 'Choose instance sizes from real CPU and memory data.'],
      ['Schedule test systems', 'Stop development servers at night and on weekends.'],
      ['Commit carefully', 'Use savings plans only for load that is steady.']],
    'Review costs every month, not only when the bill surprises you.'),
  post('Terraform Mistakes Worth Avoiding', 'Terraform', ['terraform', 'iac'],
    'Infrastructure as Code is powerful, which means mistakes spread quickly.',
    [['Local state', 'Use remote state with locking.'],
      ['One giant project', 'Split by environment and component to limit damage.'],
      ['Unread plans', 'Look for any line that destroys or replaces a resource.'],
      ['Secrets in code', 'Use a secrets manager and protect state files.'],
      ['Manual changes', 'Console edits cause drift. Change the code instead.']],
    'Treat infrastructure changes like application changes: reviewed and tested.'),
  post('Cloud Security Basics Every Team Should Have', 'General', ['cloud', 'security'],
    'You can prevent many common cloud incidents with a few settings.',
    [['Multi-factor authentication', 'Require it for everyone, especially administrators.'],
      ['Least privilege', 'Give narrow roles and review them.'],
      ['Private by default', 'No public storage buckets or open database ports.'],
      ['Audit logs', 'Keep them on and somewhere attackers cannot delete them.'],
      ['Backups', 'Store a separate copy and test restoring it.']],
    'Do these before buying more security tools.'),
  post('Linux Commands for the First Five Minutes of an Incident', 'Tutorial', ['linux', 'troubleshooting'],
    'When a server misbehaves, a calm routine beats guessing.',
    [['Load and memory', 'uptime and free -h.'],
      ['Disk', 'df -h and df -i.'],
      ['Processes', 'top, or ps aux --sort=-%cpu.'],
      ['Services and logs', 'systemctl --failed and journalctl -p err -b.'],
      ['Network', 'ss -ltnp to see what is listening.']],
    'Write down what you see and when. It helps the review afterwards.'),
  post('GitOps in Plain Language', 'DevOps', ['gitops', 'kubernetes'],
    'GitOps means Git describes what should be running, and software makes reality match it.',
    [['Declare', 'Store manifests or Helm values in a repository.'],
      ['Review', 'Changes arrive as pull requests.'],
      ['Reconcile', 'A tool such as Argo CD or Flux applies them and reports drift.'],
      ['Roll back', 'Revert the commit.']],
    'Start with one non-critical service before moving everything.'),
  post('Observability: Metrics, Logs and Traces', 'DevOps', ['monitoring', 'observability'],
    'Each signal answers a different question, and you need all three as systems grow.',
    [['Metrics', 'Is something wrong, and how badly?'],
      ['Logs', 'What exactly happened?'],
      ['Traces', 'Which service in the request path is slow or failing?'],
      ['Alerts', 'Alert on user impact and link a runbook.']],
    'OpenTelemetry is a good vendor-neutral place to begin.'),
];

(async () => {
  const email = process.argv[2];
  if (!email) throw new Error('Usage: node seedBlogLibrary.js <owner email>');
  await mongoose.connect(process.env.MONGODB_URI);
  const owner = await User.findOne({ email });
  if (!owner) throw new Error('No user with that email');
  let added = 0;
  for (const p of posts) {
    if (await Blog.exists({ title: p.title })) continue;
    await Blog.create({ ...p, author: owner._id, authorName: 'DeployDojo Team' });
    added += 1;
  }
  console.log(`Added ${added} of ${posts.length} posts; ${await Blog.countDocuments()} in total.`);
  await mongoose.disconnect();
})().catch(async (e) => { console.error(e.message); await mongoose.disconnect(); process.exit(1); });
