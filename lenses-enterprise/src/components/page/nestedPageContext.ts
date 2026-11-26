import { createContext } from 'react'

/**
 * True inside a page that already shows its own title and embeds another page below it
 * (Ship embeds Environments, Pipeline and Flows; Agents embeds the runtime inspector).
 * The embedded page's header then renders a section heading, so the document keeps one h1.
 */
export const NestedPageContext = createContext(false)
