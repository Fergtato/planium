import type { ReactNode } from "react";
import { Button, TopBar } from "hexium";
import { useRouter, useScrollMemory } from "./router";

interface Props {
  title: string;
  /** One muted line under the title. */
  about?: ReactNode;
  /** The page above this one. Leave it out on a main view. */
  parent?: { label: string; to: string };
  /** At most one of these is `variant="primary"`. */
  actions?: ReactNode;
  children?: ReactNode;
}

/** Every page's frame: top bar, title, content. */
export function Page({ title, about, parent, actions, children }: Props) {
  const { navigate, canGoBack } = useRouter();
  useScrollMemory();
  return (
    <>
      <TopBar
        lead={parent && <Button variant="ghost" size="sm" icon="chevron-left" aria-label={`Back to ${parent.label}`} onClick={() => (canGoBack ? history.back() : navigate(parent.to))} />}
        crumbs={parent ? [<a key="up" href={parent.to} onClick={(e) => { e.preventDefault(); navigate(parent.to); }}>{parent.label}</a>, title] : [title]}
        actions={actions}
      />
      <div className="cx-canvas">
        <div className="page">
          <header className="cx-page-head">
            <h1>{title}</h1>
            {about && <p>{about}</p>}
          </header>
          {children}
        </div>
      </div>
    </>
  );
}
