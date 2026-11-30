#!/usr/bin/env node

/**
 * Awesome AI Tools - Auto-sync generator from ToolifyNav Sanity dataset.
 * Zero external dependencies — runs directly in Node.js 18+.
 */

const fs = require('node:fs');
const path = require('node:path');

const SANITY_PROJECT_ID = '8zf2m0g8';
const SANITY_DATASET = 'production';
const SANITY_API_VERSION = '2025-02-06';
const SITE_URL = 'https://toolifynav.com';

const GROQ_QUERY = `*[_type == "item" && ((status == "active" || status == "published") && (!defined(publicationStatus) || publicationStatus != "unpublished"))] | order(coalesce(upvotes, 0) desc, coalesce(editorialRating, 0) desc, _createdAt desc){
  _id,
  name,
  "slug": slug.current,
  description,
  url,
  pricing,
  "categoryName": category->name,
  "catRef": category._ref,
  "subCategoryName": subCategory->name,
  editorialRating,
  upvotes
}`;

function parseCategory(catName, catRef) {
  if (catName && typeof catName === 'string' && catName.trim()) {
    return catName.trim();
  }
  if (!catRef || typeof catRef !== 'string') {
    return 'Productivity & Utilities';
  }
  const slug = catRef.replace(/^itemCategory[\.-]/, '');
  if (!slug) return 'Productivity & Utilities';

  const words = slug.split('-');
  return words
    .map((w) => {
      if (w.toLowerCase() === 'and') return '&';
      if (w.toLowerCase() === 'ai') return 'AI';
      if (w.toLowerCase() === 'ui') return 'UI';
      if (w.toLowerCase() === 'seo') return 'SEO';
      return w.charAt(0).toUpperCase() + w.slice(1);
    })
    .join(' ');
}

function formatPricing(pricing) {
  if (!pricing || !pricing.type) return 'Free';
  const type = pricing.type.toLowerCase();
  if (type === 'free') return 'Free';
  if (type === 'freemium') return 'Freemium';
  if (type === 'paid') {
    if (pricing.price) {
      return `Paid ($${pricing.price}${pricing.currency === 'USD' ? '' : ` ${pricing.currency}`})`;
    }
    return 'Paid';
  }
  return 'Freemium';
}

function cleanMarkdown(text) {
  if (!text) return '';
  return text.replace(/[\r\n]+/g, ' ').replace(/\|/g, '\\|').trim();
}

function slugify(text) {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/\s+/g, '-');
}

async function fetchTools() {
  const endpoint = `https://${SANITY_PROJECT_ID}.api.sanity.io/v${SANITY_API_VERSION}/data/query/${SANITY_DATASET}?query=${encodeURIComponent(
    GROQ_QUERY
  )}`;
  const res = await fetch(endpoint);
  if (!res.ok) {
    throw new Error(`Sanity query failed: ${res.status} ${res.statusText}`);
  }
  const json = await res.json();
  return json.result || [];
}

function groupByCategory(items) {
  const groups = new Map();

  for (const item of items) {
    const catName = parseCategory(item.categoryName, item.catRef);
    if (!groups.has(catName)) {
      groups.set(catName, []);
    }
    groups.get(catName).push(item);
  }

  // Sort categories: put high-demand categories first
  const priorityOrder = [
    'Coding & Development',
    'Writing & Content',
    'Writing & Editing',
    'Marketing & Advertising',
    'Image & Design',
    'Image Generation & Editing',
    'Video & Animation',
    'Music & Audio',
    'Research & Data Analysis',
    'Office & Productivity',
    'Productivity & Utilities',
    'Chatbots & Virtual Assistants',
    'Education & Translation',
    'Social Media Management',
    'Design & UI',
  ];

  const sortedCategories = Array.from(groups.keys()).sort((a, b) => {
    const idxA = priorityOrder.indexOf(a);
    const idxB = priorityOrder.indexOf(b);
    if (idxA !== -1 && idxB !== -1) return idxA - idxB;
    if (idxA !== -1) return -1;
    if (idxB !== -1) return 1;
    return a.localeCompare(b);
  });

  return { groups, sortedCategories };
}

function generateMarkdown(items) {
  const { groups, sortedCategories } = groupByCategory(items);
  const totalCount = items.length;
  const dateStr = new Date().toISOString().split('T')[0];

  let md = `# Awesome AI Tools [![Awesome](https://awesome.re/badge.svg)](https://awesome.re)\n\n`;
  md += `> A curated directory of **${totalCount}+** hand-picked, battle-tested AI tools, models, and workflows across coding, content creation, design, and automation.\n\n`;
  md += `Continuously maintained and verified by **[ToolifyNav](https://toolifynav.com)** — the curated AI tools directory.\n\n`;
  md += `[![ToolifyNav](https://img.shields.io/badge/Directory-ToolifyNav.com-black?style=flat&logo=safari)](${SITE_URL}) `;
  md += `[![Tools Count](https://img.shields.io/badge/Curated%20Tools-${totalCount}-blue?style=flat)](${SITE_URL}) `;
  md += `[![Last Updated](https://img.shields.io/badge/Last%20Updated-${dateStr}-green?style=flat)](${SITE_URL})\n\n`;

  md += `## Table of Contents\n\n`;
  for (const cat of sortedCategories) {
    const anchor = slugify(cat);
    const count = groups.get(cat).length;
    md += `- [${cat} (${count})](#${anchor})\n`;
  }
  md += `- [Submit Your AI Tool](#submit-your-ai-tool)\n`;
  md += `- [License](#license)\n\n`;

  md += `---\n\n`;

  for (const cat of sortedCategories) {
    const catItems = groups.get(cat);
    md += `## ${cat}\n\n`;

    for (const item of catItems) {
      const name = item.name;
      const websiteUrl = item.url || `${SITE_URL}/item/${item.slug}`;
      const detailUrl = `${SITE_URL}/item/${item.slug}`;
      const pricing = formatPricing(item.pricing);
      const description = cleanMarkdown(item.description);

      md += `- **[${name}](${websiteUrl})** (\`${pricing}\`) — ${description} [Review & Details on ToolifyNav](${detailUrl})\n`;
    }
    md += `\n`;
  }

  md += `---\n\n`;
  md += `## Submit Your AI Tool\n\n`;
  md += `Are you building an AI product or SaaS? Get listed on the public directory to reach active software buyers and practitioners:\n\n`;
  md += `👉 **[Submit a tool on ToolifyNav](${SITE_URL}/submit)**\n\n`;
  md += `- Free badge-verified launches and instant featured placements available.\n`;
  md += `- Strict verification against broken links and spam.\n\n`;

  md += `## Star History\n\n`;
  md += `[![Star History Chart](https://api.star-history.com/svg?repos=forleoliang/awesome-ai-tools&type=Date)](https://star-history.com/#forleoliang/awesome-ai-tools&Date)\n\n`;

  md += `## License\n\n`;
  md += `[MIT](LICENSE) © [ToolifyNav](${SITE_URL})\n`;

  return md;
}

async function run() {
  console.log('Fetching live tools from ToolifyNav Sanity dataset...');
  const items = await fetchTools();
  console.log(`Fetched ${items.length} tools.`);

  const markdown = generateMarkdown(items);
  const outPath = path.resolve(__dirname, '../README.md');
  fs.writeFileSync(outPath, markdown, 'utf8');
  console.log(`Updated ${outPath} successfully.`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
