import { lazy, Suspense, useEffect, useRef } from "react";
import { attachSwipeBack, Icon, isLayerOpen, PhoneBar, Sidebar, usePhone, type IconName } from "hexium";
import { EditorPage } from "./editor/EditorPage";
import { Mark } from "./mark";
import { useRouter } from "./router";
import { Plans } from "./views/Plans";
import { Settings } from "./views/Settings";

const History = lazy(() => import("./views/History"));

/** The main views, in the sidebar and in the phone's bar. */
const VIEWS: { id: string; label: string; icon: IconName }[] = [
  { id: "/", label: "Plans", icon: "map" },
  { id: "/settings", label: "Settings", icon: "sliders" },
];

export function App() {
  const phone = usePhone(), { path, navigate } = useRouter(), shell = useRef<HTMLDivElement>(null);
  const [, area, id, sub] = path.split("/"), editing = area === "plan" && !!id && !sub;

  // An app opened from the iPhone's Home Screen has no swipe back of its own.
  useEffect(() => {
    const installed = "standalone" in navigator && navigator.standalone === true;
    if (!phone || !installed || !shell.current || editing) return;
    return attachSwipeBack(shell.current, () => ((history.state as { idx?: number } | null)?.idx ?? 0) > 0, isLayerOpen);
  }, [phone, editing]);

  if (editing) return <div className="cx-shell pl-editor"><EditorPage key={id} id={id} /></div>;

  const open = (to: string) => { if (to !== path) navigate(to); else document.querySelector(".cx-canvas")?.scrollTo({ top: 0, behavior: "smooth" }); };
  const current = area === "settings" ? "/settings" : "/";
  return (
    <div className="cx-shell" ref={shell}>
      {!phone && (
        <Sidebar
          title={<span className="brand"><Mark />Planium</span>} active={current} onSelect={open} sections={[{ items: VIEWS.slice(0, 1) }]}
          footer={<button type="button" className="cx-nav" aria-current={current === "/settings" ? "page" : undefined} onClick={() => open("/settings")}><Icon name="sliders" size={16} /><span className="cx-nav__label">Settings</span></button>}
        />
      )}
      <main className="cx-main">
        {area === "settings" ? <Settings /> : area === "plan" && sub === "history" ? <Suspense fallback={null}><History id={id} /></Suspense> : <Plans />}
      </main>
      {phone && <PhoneBar items={VIEWS} active={current} onSelect={open} />}
    </div>
  );
}
