const axios = require('axios');
const Parser = require('rss-parser');
const NewsItem = require('../models/NewsItem');

const FEEDS = [
  ['Kubernetes', 'tools', 'https://kubernetes.io/feed.xml'],
  ['Docker', 'tools', 'https://www.docker.com/blog/feed/'],
  ['HashiCorp', 'tools', 'https://www.hashicorp.com/blog/feed.xml'],
  ['GitHub Changelog', 'tools', 'https://github.blog/changelog/feed/'],
  ['CNCF', 'devops', 'https://www.cncf.io/feed/'],
  ['DevOps.com', 'devops', 'https://devops.com/feed/'],
  ['InfoQ DevOps', 'devops', 'https://feed.infoq.com/devops/'],
  ['AWS DevOps', 'cloud', 'https://aws.amazon.com/blogs/devops/feed/'],
  ['AWS What\'s New', 'cloud', 'https://aws.amazon.com/about-aws/whats-new/recent/feed/'],
  ['Azure', 'cloud', 'https://azure.microsoft.com/en-us/blog/feed/'],
  ['Google Cloud', 'cloud', 'https://cloudblog.withgoogle.com/rss/'],
];

const RELEASE = /\b(releas\w+|launch\w*|announc\w+|introduc\w+|now (generally )?available|generally available|general availability)\b|\bv?\d+\.\d+\b/i;
const REFRESH_MS = 6 * 60 * 60 * 1000;
const parser = new Parser();

const clean = (text, max) => {
  const t = String(text || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  return t.length > max ? `${t.slice(0, max).trimEnd()}…` : t;
};

async function fetchFeed([source, topic, url]) {
  const { data } = await axios.get(url, { timeout: 15000, responseType: 'text', maxContentLength: 5 * 1024 * 1024 });
  const feed = await parser.parseString(data);
  const ops = feed.items.slice(0, 20).flatMap((item) => {
    const publishedAt = new Date(item.isoDate || item.pubDate);
    const title = clean(item.title, 200);
    if (!title || !/^https?:\/\//.test(item.link || '') || Number.isNaN(publishedAt.getTime())) return [];
    return [{
      updateOne: {
        filter: { link: item.link },
        update: { $set: { title, summary: clean(item.contentSnippet || item.content, 240), source, topic, isRelease: RELEASE.test(title), publishedAt } },
        upsert: true,
      },
    }];
  });
  if (ops.length) await NewsItem.bulkWrite(ops);
  return ops.length;
}

// A feed that is down must not stop the others
async function refreshNews() {
  const results = await Promise.allSettled(FEEDS.map(fetchFeed));
  results.forEach((r, i) => { if (r.status === 'rejected') console.warn(`News feed failed (${FEEDS[i][0]}): ${r.reason.message}`); });
  const ok = results.filter((r) => r.status === 'fulfilled').length;
  console.log(`News refreshed: ${ok}/${FEEDS.length} feeds`);
}

function startNewsSchedule() {
  const run = () => refreshNews().catch((e) => console.warn('News refresh failed:', e.message));
  run();
  setInterval(run, REFRESH_MS).unref();
}

module.exports = { refreshNews, startNewsSchedule };
