const mongoose = require('mongoose');

// One headline from a public feed. We keep a short summary and link to the original, never the full article.
const newsItemSchema = new mongoose.Schema({
  link: { type: String, required: true, unique: true },
  title: { type: String, required: true },
  summary: { type: String, default: '' },
  source: { type: String, required: true },
  topic: { type: String, enum: ['devops', 'cloud', 'tools'], required: true },
  isRelease: { type: Boolean, default: false },
  publishedAt: { type: Date, required: true },
});

// Old news is removed automatically after 60 days
newsItemSchema.index({ publishedAt: 1 }, { expireAfterSeconds: 60 * 24 * 60 * 60 });

module.exports = mongoose.model('NewsItem', newsItemSchema);
