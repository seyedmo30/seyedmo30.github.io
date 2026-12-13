# Per page SEO

Quartz 4.5.2 reads these optional fields from YAML frontmatter:

- `title`: visible article title and fallback HTML title.
- `seoTitle`: HTML, social, and generated social image title. It does not change Markdown headings.
- `description`: custom description; otherwise Quartz derives one from page text.
- `image`: page image for Open Graph, Twitter Cards, and Article JSON-LD. Use an absolute URL or a path from the site root, such as `/static/images/kafka-cover.png`.
- `author`, `date`, `tags`: author, publication date, and topics. Quartz already parses `date` as its created/published date and `tags` for its tag pages.
- `canonicalURL`: optional absolute canonical URL. Invalid values fall back to the route URL.
- `noindex: true`: adds `noindex, nofollow` and excludes the page from the sitemap.

SEO title falls back to `title`, then Quartz's localized untitled value. Description falls back to Quartz's generated page description. Canonical URLs use `https://www.mo30.ir/devlog/` plus Quartz's routed slug, with a trailing slash. The supported Quartz URL override is `permalink`; `slug` is not used because changing only that field would desynchronize Quartz links and emitted routes.

When `image` is missing, the existing CustomOgImages emitter generates a page image, then uses `/static/og-image.png` as the site default. Image metadata uses absolute URLs. The built in ContentIndex continues to emit RSS.

```yaml
---
title: "معماری کافکا"
seoTitle: "Apache Kafka Architecture Explained | Devlog"
description: "A guide to Kafka brokers, partitions, replication, and consumer groups."
image: "/static/images/kafka-cover.png"
author: "Mostafa"
date: 2026-12-10
tags:
  - Kafka
  - Distributed Systems
canonicalURL: "https://www.mo30.ir/devlog/kafka-architecture/"
noindex: false
---
```

To validate, run `npm test` and `npx quartz build -d content`. Inspect `public/<route>/index.html` and `public/sitemap.xml` for metadata and emitted URLs. The deployment workflow copies the repository root `robots.txt` to the domain root; it points crawlers to the Quartz sitemap at `/devlog/sitemap.xml`.
