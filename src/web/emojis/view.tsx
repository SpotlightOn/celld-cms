import type { JSX } from "hono/jsx/jsx-runtime";
import { emojiGroups, type EmojiGroup } from "./data";
import type { Session } from "../../lib/auth";
import { renderPage } from "../../layout/default";
import type { NavItem } from "../../components/navigation";
import { assets } from "./paths";
import type { SiteShell } from "../../layout/default";

function EmojiGroupSection({ group }: { group: EmojiGroup }): JSX.Element {
  return (
    <section class="emoji-group">
      <h2 class="emoji-group__title">{group.name}</h2>
      <ul class="emoji-grid">
        {group.emojis.map(({ char, name }) => (
          <li class="emoji-grid__item">
            <span class="emoji-grid__char" aria-hidden="true">{char}</span>
            <span class="emoji-grid__name">{name}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** `/page/emojis` — emoji list grouped by category, in the spirit of emojidb.org. */
export function renderEmojis(
  path: string,
  session: Session | null,
  site?: SiteShell,
): string {
  const total = emojiGroups.reduce((sum, group) => sum + group.emojis.length, 0);
  return renderPage(
    {
      title: `${site?.siteName ?? "celld-hono"} — Emojis`,
      path,
      assets,
      session,
      site,
    },
    <>
      <h1>Emoji list</h1>
      <p class="lead">{total} emojis in {emojiGroups.length} groups. Copy the one you need.</p>
      {emojiGroups.map((group) => <EmojiGroupSection group={group} />)}
    </>,
  );
}
