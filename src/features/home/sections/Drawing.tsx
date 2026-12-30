import { formatNumber } from "@/lib/format";
import { t } from "@/lib/i18n";
import { storyParts } from "../story/labels";
import { storyBuild } from "../story/scenes";
import { DrawingView } from "./DrawingView";

const text = t.hero.drawing;

/** The wardrobe of the story once more, as the maker gets it: a numbered drawing and its list. */
export function Drawing() {
  const parts = storyBuild.parts.length;
  const rows = storyParts.map((part) => ({
    no: part.no,
    name: t.engine.parts[part.name],
    size: part.b ? `${formatNumber(part.a)} × ${formatNumber(part.b)}` : formatNumber(part.a),
    qty: part.qty,
  }));
  return (
    <section aria-labelledby="chizma" className="bg-paper">
      <div className="page-x pb-20 pt-16 md:pb-28 md:pt-28">
        <h2 id="chizma" className="max-w-[14ch] text-poster">
          {text.title}
        </h2>
        <p className="mt-5 max-w-[52ch] text-lg md:text-xl">{text.text(rows.length, parts)}</p>
        <DrawingView rows={rows} alt={text.alt(parts)} />
      </div>
    </section>
  );
}
