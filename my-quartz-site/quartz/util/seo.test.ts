import test from "node:test"
import assert from "node:assert/strict"
import { canonicalForSlug, normalizeCanonical, resolveDescription, resolveSeoTitle, safeJsonLd, sitemapUrls } from "./seo"
import { FullSlug } from "./path"

test("canonical routes retain Quartz base path", () => {
  assert.equal(canonicalForSlug("www.mo30.ir/devlog", "kafka" as FullSlug), "https://www.mo30.ir/devlog/kafka/")
})

test("SEO title and description use predictable fallbacks", () => {
  assert.equal(resolveSeoTitle(undefined, "Visible title", "Untitled"), "Visible title")
  assert.equal(resolveSeoTitle(undefined, undefined, "Untitled"), "Untitled")
  assert.equal(resolveDescription(undefined, "Generated from content", "No description"), "Generated from content")
  assert.equal(resolveDescription(undefined, "", "No description"), "No description")
})

test("canonical override is accepted and invalid values fall back", () => {
  assert.equal(normalizeCanonical("https://example.com/canonical", "fallback"), "https://example.com/canonical")
  assert.equal(normalizeCanonical("javascript:alert(1)", "fallback"), "fallback")
})

test("sitemap omits noindex pages and duplicate canonicals", () => {
  const urls = sitemapUrls("www.mo30.ir/devlog", [
    { slug: "one" as FullSlug },
    { slug: "two" as FullSlug, canonicalURL: "https://www.mo30.ir/devlog/one/" },
    { slug: "private" as FullSlug, noindex: true },
  ])
  assert.deepEqual(urls, ["https://www.mo30.ir/devlog/one/"])
})

test("JSON-LD escapes markup and Persian text remains valid JSON", () => {
  const encoded = safeJsonLd({ headline: "معماری <script>", description: "کافکا" })
  assert.equal(JSON.parse(encoded).headline, "معماری <script>")
  assert.ok(!encoded.includes("<script>"))
})
