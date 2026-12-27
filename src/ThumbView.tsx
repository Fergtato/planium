import { Icon } from "hexium";
import type { Thumb } from "../shared/plan.ts";

/** A plan's small line drawing. */
export const ThumbView = ({ thumb }: { thumb: Thumb | null }) => (
  <span className="pl-thumb">
    {thumb ? (
      <svg viewBox={thumb.box.join(" ")} aria-hidden>
        <path className="pl-thumb__items" d={thumb.items} /><path className="pl-thumb__walls" d={thumb.walls} />
      </svg>
    ) : <Icon name="plus" size={20} />}
  </span>
);
