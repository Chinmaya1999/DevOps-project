const express = require('express');
const NewsItem = require('../models/NewsItem');

const router = express.Router();

// Words counted in this week's headlines to show what the community is talking about
const TRENDS = {
  'AI and agents': /\b(ai|agents?|agentic|llms?|genai|mcp)\b/i,
  Kubernetes: /\b(kubernetes|k8s)\b/i,
  'Containers and Docker': /\b(docker|containers?)\b/i,
  Security: /\b(security|secure|vulnerabilit\w+|cve|supply chain)\b/i,
  'CI/CD and GitOps': /\b(ci\/cd|pipelines?|gitops|actions|argo\w*|deployments?)\b/i,
  'Infrastructure as Code': /\b(terraform|opentofu|pulumi|infrastructure as code)\b/i,
  Observability: /\b(observability|monitoring|opentelemetry|prometheus|grafana)\b/i,
  'Platform engineering': /\b(platform engineering|developer platforms?|idp)\b/i,
  'Cost and FinOps': /\b(cost|finops|pricing)\b/i,
  Serverless: /\b(serverless|lambda|functions)\b/i,
};

router.get('/', async (req, res) => {
  try {
    const filter = {};
    if (['devops', 'cloud', 'tools'].includes(req.query.topic)) filter.topic = req.query.topic;
    if (req.query.releases === 'true') filter.isRelease = true;

    const week = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const [items, recent] = await Promise.all([
      NewsItem.find(filter).sort({ publishedAt: -1 }).limit(60).select('-__v').lean(),
      NewsItem.find({ publishedAt: { $gte: week } }).select('title').lean(),
    ]);
    const trends = Object.entries(TRENDS)
      .map(([name, re]) => ({ name, count: recent.filter((n) => re.test(n.title)).length }))
      .filter((t) => t.count > 0)
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    res.json({ success: true, data: items, trends, weekTotal: recent.length });
  } catch (error) {
    console.error('Get news error:', error);
    res.status(500).json({ error: 'Failed to fetch news' });
  }
});

module.exports = router;
