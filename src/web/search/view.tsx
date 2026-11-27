import { renderPage } from "../../layout/default";
import type { Session } from "../../lib/auth";
import type { SiteShell } from "../../layout/default";
import { ui } from "../../lib/ui-strings";
import type { SearchResult } from "./backend";

function esc(value: string): string {
  return value;
}

export function renderSearchPage(
  path: string,
  session: Session | null,
  site: SiteShell | undefined,
  query: string,
  results: SearchResult[],
  canonical?: string,
): string {
  const siteName = site?.siteName ?? "celld-hono";
  const q = query.trim();
  const title = q ? `${ui.search.title}: ${q} — ${siteName}` : `${ui.search.title} — ${siteName}`;
  return renderPage(
    {
      title,
      description: q ? `Search results for "${q}"` : "Search the site",
      path,
      canonical,
      session,
      site,
    },
    <>
      <h1>{ui.search.title}</h1>
      <div class="card prose">
        <form class="search-form" method="get" action="/search" role="search">
          <label for="q" class="search-form__label">{ui.search.label}</label>
          <div class="search-form__row">
            <input id="q" class="search-form__input" type="search" name="q" value={q} placeholder={ui.search.placeholder} minLength={2} />
            <button class="pb-button" type="submit">{ui.search.submit}</button>
          </div>
        </form>
        {q.length > 0 && q.length < 2 ? <p>{ui.search.minChars}</p> : null}
        {q.length >= 2 ? (
          results.length > 0 ? (
            <div>
              <p>
                {results.length} result{results.length === 1 ? "" : "s"} for <strong>{q}</strong>
              </p>
              <ul class="search-results">
                {results.map((item) => (
                  <li class="search-results__item">
                    <a class="search-results__link" href={item.href}>{item.title}</a>
                    <span class="search-results__meta">{item.type}</span>
                    {item.snippet ? <p class="search-results__snippet">{item.snippet}</p> : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p>{ui.search.noResults(q)}</p>
          )
        ) : (
          <p>{ui.search.prompt}</p>
        )}
      </div>
    </>,
  );
}
