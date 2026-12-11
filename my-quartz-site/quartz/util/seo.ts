import { FullSlug, joinSegments, simplifySlug } from "./path"

export function canonicalForSlug(baseUrl: string, slug: FullSlug): string {
  const site = new URL(baseUrl.includes("://") ? baseUrl : `https://${baseUrl}`)
  const path = joinSegments(site.pathname, simplifySlug(slug)).replace(/\/$/, "")
  return new URL(`${path || "/"}/`.replace(/\/+/g, "/"), site.origin).toString()
}

export function absolutePageUrl(baseUrl: string, slug: FullSlug): string {
  return canonicalForSlug(baseUrl, slug)
}

export function resolveSeoTitle(seoTitle: unknown, title: unknown, fallback: string): string {
  return [seoTitle, title, fallback].find((value) => typeof value === "string" && value.trim()) as string
}

export function resolveDescription(custom: unknown, generated: string, fallback: string): string {
  return [custom, generated, fallback].find((value) => typeof value === "string" && value.trim()) as string
}

export function safeJsonLd(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026")
}

export function normalizeCanonical(value: unknown, fallback: string): string {
  if (typeof value !== "string" || !value.trim()) return fallback
  try {
    const url = new URL(value)
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : fallback
  } catch {
    return fallback
  }
}

export function sitemapCanonical(baseUrl: string, slug: FullSlug, custom?: unknown): string {
  return normalizeCanonical(custom, canonicalForSlug(baseUrl, slug))
}

export type SitemapItem = { slug: FullSlug; canonicalURL?: unknown; noindex?: unknown }

export function sitemapUrls(baseUrl: string, items: SitemapItem[]): string[] {
  return [...new Set(items.filter((item) => item.noindex !== true && item.noindex !== "true")
    .map((item) => sitemapCanonical(baseUrl, item.slug, item.canonicalURL)))]
}
