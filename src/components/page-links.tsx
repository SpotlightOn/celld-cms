/**
 * A list of links to the pages of the account.
 */

import type { JSX } from "hono/jsx/jsx-runtime";
import type { AccountPage } from "../lib/auth/pages";

export interface PageLinksProps {
  /** The pages to link to. */
  pages: readonly AccountPage[];
  /** The text between two links. */
  separator?: string;
}

/** The links to the pages of the account, separated by a text. */
export function PageLinks({ pages, separator = " · " }: PageLinksProps): JSX.Element {
  return (
    <>
      {pages.map((page, index) => (
        <>
          {index > 0 ? separator : null}
          <a href={page.href}>{page.label}</a>
        </>
      ))}
    </>
  );
}
