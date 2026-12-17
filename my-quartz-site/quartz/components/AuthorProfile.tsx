import {
  QuartzComponent,
  QuartzComponentConstructor,
  QuartzComponentProps,
} from "./types"

import { joinSegments, pathToRoot } from "../util/path"

interface Options {
  name: string
  title: string
  bio: string
  avatar: string
  github?: string
  linkedin?: string
  email?: string
}

export default ((opts: Options) => {
  const AuthorProfile: QuartzComponent = ({
    fileData,
    displayClass,
  }: QuartzComponentProps) => {
    const avatar = joinSegments(
      pathToRoot(fileData.slug!),
      `static/${opts.avatar}`,
    )

    return (
      <section class={`author-profile ${displayClass ?? ""}`}>
        <img
          class="author-avatar"
          src={avatar}
          alt={opts.name}
        />

        <h3 class="author-name">{opts.name}</h3>

        <div class="author-title">{opts.title}</div>

        <p class="author-bio">{opts.bio}</p>

        <div class="author-social">
          {opts.github && (
            <a href={opts.github} target="_blank" rel="noopener noreferrer">
              GitHub
            </a>
          )}

          {opts.linkedin && (
            <a href={opts.linkedin} target="_blank" rel="noopener noreferrer">
              LinkedIn
            </a>
          )}

          {opts.email && (
            <a href={`mailto:${opts.email}`}>
              Email
            </a>
          )}
        </div>
      </section>
    )
  }

  AuthorProfile.css = `
    .author-profile {
      text-align: center;
      padding: 1.25rem 0.75rem;
      border: 1px solid var(--lightgray);
      border-radius: 14px;
      background: var(--light);
    }

    .author-profile .author-avatar {
      display: block;
      width: 96px;
      height: 96px;
      object-fit: cover;
      border-radius: 50%;
      margin: 0 auto 12px;
      border: 3px solid var(--lightgray);
    }

    .author-profile .author-name {
      margin: 0 0 6px;
      font-size: 1.2rem;
      color: var(--dark);
    }

    .author-profile .author-title {
      font-size: 0.85rem;
      color: var(--secondary);
      font-weight: 600;
    }

    .author-profile .author-bio {
      font-size: 0.85rem;
      line-height: 1.7;
      color: var(--darkgray);
      margin: 12px 0;
    }

    .author-profile .author-social {
      display: flex;
      justify-content: center;
      flex-wrap: wrap;
      gap: 8px;
      border-top: 1px solid var(--lightgray);
      padding-top: 14px;
    }

    .author-profile .author-social a {
      font-size: 0.8rem;
      padding: 5px 10px;
      border: 1px solid var(--lightgray);
      border-radius: 6px;
      color: var(--secondary);
      text-decoration: none;
      transition: all 0.2s ease;
    }

    .author-profile .author-social a:hover {
      background: var(--secondary);
      color: var(--light);
    }
  `

  return AuthorProfile
}) satisfies QuartzComponentConstructor<Options>