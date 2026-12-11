import { i18n } from "../i18n"
import { FullSlug, getFileExtension, joinSegments, pathToRoot } from "../util/path"
import { CSSResourceToStyleElement, JSResourceToScriptElement } from "../util/resources"
import { googleFontHref, googleFontSubsetHref } from "../util/theme"
import { QuartzComponent, QuartzComponentConstructor, QuartzComponentProps } from "./types"
import { unescapeHTML } from "../util/escape"
import { CustomOgImagesEmitterName } from "../plugins/emitters/ogImage"
import { absolutePageUrl, normalizeCanonical, resolveDescription, resolveSeoTitle, safeJsonLd } from "../util/seo"
export default (() => {
  const Head: QuartzComponent = ({
    cfg,
    fileData,
    externalResources,
    ctx,
  }: QuartzComponentProps) => {
    const titleSuffix = cfg.pageTitleSuffix ?? ""
    const title = resolveSeoTitle(fileData.frontmatter?.seoTitle, fileData.frontmatter?.title, i18n(cfg.locale).propertyDefaults.title) + titleSuffix
    const description = resolveDescription(
      fileData.frontmatter?.socialDescription ?? fileData.frontmatter?.description,
      unescapeHTML(fileData.description?.trim() ?? ""),
      i18n(cfg.locale).propertyDefaults.description,
    )

    const { css, js, additionalHead } = externalResources

    const url = new URL(`https://${cfg.baseUrl ?? "example.com"}`)
    const path = url.pathname as FullSlug
    const baseDir = fileData.slug === "404" ? path : pathToRoot(fileData.slug!)
    const iconPath = joinSegments(baseDir, "static/icon.png")

    // Url of current page
    const socialUrl =
      fileData.slug === "404" ? url.toString() : absolutePageUrl(cfg.baseUrl ?? "www.mo30.ir", fileData.slug!)
    const canonical = normalizeCanonical(fileData.frontmatter?.canonicalURL, socialUrl)
    const isArticle = Boolean(fileData.filePath && fileData.slug !== "index" && !fileData.slug?.startsWith("tags/"))

    const usesCustomOgImage = ctx.cfg.plugins.emitters.some(
      (e) => e.name === CustomOgImagesEmitterName,
    )
    const ogImageDefaultPath = `https://${cfg.baseUrl}/static/og-image.png`

    return (
      <head>
        <title>{title}</title>
        <meta charSet="utf-8" />
        {cfg.theme.cdnCaching && cfg.theme.fontOrigin === "googleFonts" && (
          <>
            <link rel="preconnect" href="https://fonts.googleapis.com" />
            <link rel="preconnect" href="https://fonts.gstatic.com" />
            <link rel="stylesheet" href={googleFontHref(cfg.theme)} />
            {cfg.theme.typography.title && (
              <link rel="stylesheet" href={googleFontSubsetHref(cfg.theme, cfg.pageTitle)} />
            )}
          </>
        )}
        <link rel="preconnect" href="https://cdnjs.cloudflare.com" crossOrigin="anonymous" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />

        <meta name="og:site_name" content={cfg.pageTitle}></meta>
        <meta property="og:title" content={title} />
        <meta property="og:type" content={isArticle ? "article" : "website"} />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={title} />
        <meta name="twitter:description" content={description} />
        <meta property="og:description" content={description} />
        <meta property="og:image:alt" content={description} />

        {!usesCustomOgImage && (
          <>
            <meta property="og:image" content={ogImageDefaultPath} />
            <meta property="og:image:url" content={ogImageDefaultPath} />
            <meta name="twitter:image" content={ogImageDefaultPath} />
            <meta
              property="og:image:type"
              content={`image/${getFileExtension(ogImageDefaultPath) ?? "png"}`}
            />
          </>
        )}

        {cfg.baseUrl && (
          <>
            <meta property="twitter:domain" content={cfg.baseUrl}></meta>
            <meta property="og:url" content={canonical}></meta>
            <meta property="twitter:url" content={canonical}></meta>
          </>
        )}

        <link rel="icon" href={iconPath} />
        <meta name="description" content={description} />
        <link rel="canonical" href={canonical} />
        {fileData.frontmatter?.author && <meta name="author" content={fileData.frontmatter.author} />}
        <meta name="robots" content={fileData.frontmatter?.noindex === true ? "noindex, nofollow" : "index, follow"} />
        {isArticle && (
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd({
            "@context": "https://schema.org",
            "@type": "BlogPosting",
            headline: fileData.frontmatter?.seoTitle ?? fileData.frontmatter?.title ?? title,
            description,
            ...(fileData.frontmatter?.image ? { image: new URL(fileData.frontmatter.image, `https://${cfg.baseUrl}/`).toString() } : {}),
            ...(fileData.frontmatter?.author ? { author: { "@type": "Person", name: fileData.frontmatter.author } } : {}),
            ...(fileData.frontmatter?.tags?.length ? { keywords: fileData.frontmatter.tags } : {}),
            ...(fileData.frontmatter?.published ? { datePublished: new Date(fileData.frontmatter.published).toISOString() } : {}),
            ...(fileData.frontmatter?.modified ? { dateModified: new Date(fileData.frontmatter.modified).toISOString() } : {}),
            mainEntityOfPage: { "@type": "WebPage", "@id": canonical },
            publisher: { "@type": "Organization", name: cfg.pageTitle, url: `https://${cfg.baseUrl}/` },
          }) }} />
        )}
        <meta name="generator" content="Quartz" />

        {css.map((resource) => CSSResourceToStyleElement(resource, true))}
        {js
          .filter((resource) => resource.loadTime === "beforeDOMReady")
          .map((res) => JSResourceToScriptElement(res, true))}
        {additionalHead.map((resource) => {
          if (typeof resource === "function") {
            return resource(fileData)
          } else {
            return resource
          }
        })}
      </head>
    )
  }

  return Head
}) satisfies QuartzComponentConstructor
