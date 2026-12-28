import type { AnchorHTMLAttributes } from 'react'
import { Link } from 'react-router-dom'
import ReactMarkdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import {
  isProbablyExternalHttpUrl,
  markdownHrefToStudioTo,
} from '../util/markdownStudioLink'

type Props = {
  text: string
  className?: string
  /**
   * The level the text's top heading (`#`) is rendered at; deeper headings shift with it.
   * Author text shown under a page's own headings starts lower, so the page keeps one h1.
   */
  topHeadingLevel?: 1 | 2 | 3 | 4 | 5 | 6
}

const HEADINGS = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'] as const

function headingComponents(top: number): Components {
  const components: Components = {}
  if (top <= 1) return components
  HEADINGS.forEach((tag, index) => {
    components[tag] = HEADINGS[Math.min(HEADINGS.length - 1, index + top - 1)]
  })
  return components
}

type MdAnchorProps = AnchorHTMLAttributes<HTMLAnchorElement>

/**
 * Root-relative and same-origin absolute links stay in the Studio SPA. Plain `/plan?…`
 * would otherwise leave `/studio/…` and load Classic in the top window (often a broken
 * or blank-looking view).
 */
function MarkdownAnchor(props: MdAnchorProps) {
  const { href, children, ...rest } = props
  const raw = href ?? ''
  const studioTo = markdownHrefToStudioTo(raw)

  if (studioTo != null) {
    return (
      <Link to={studioTo} {...rest}>
        {children}
      </Link>
    )
  }

  if (isProbablyExternalHttpUrl(raw)) {
    return (
      <a href={raw} target="_blank" rel="noreferrer" {...rest}>
        {children}
      </a>
    )
  }

  return <a {...props} />
}

/** Renders GitHub-flavored Markdown with KS-friendly class wrapper. */
export function MarkdownBody({ text, className = '', topHeadingLevel = 1 }: Props) {
  return (
    <div className={`md-prose ${className}`.trim()}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{ ...headingComponents(topHeadingLevel), a: MarkdownAnchor }}
      >
        {text}
      </ReactMarkdown>
    </div>
  )
}
