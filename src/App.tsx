import { useEffect, useRef } from "react";
import { attachSwipeBack, Icon, isLayerOpen, PhoneBar, Sidebar, usePhone, useTheme, type IconName } from "hexium";
import { Mark } from "./mark";
import { usePrefs } from "./prefs";
import { useRouter } from "./router";
import { Home } from "./views/Home";
import { Settings } from "./views/Settings";

/** The main views, in the sidebar and in the phone's bar. */
const VIEWS: { id: string; label: string; icon: IconName }[] = [
  { id: "/", label: "Home", icon: "home" },
  { id: "/settings", label: "Settings", icon: "sliders" },
];

function View({ path }: { path: string }) {
  switch (path.split("/")[1]) {
    case "settings":
      return <Settings />;
    default:
      return <Home />;
  }
}

export function App() {
  const phone = usePhone();
  const { path, navigate } = useRouter();
  const main = useRef<HTMLElement>(null);
  useTheme(usePrefs().theme, "planium.theme");

  // An app opened from the iPhone's Home Screen has no swipe back of its own.
  useEffect(() => {
    const installed = "standalone" in navigator && navigator.standalone === true;
    if (!phone || !installed || !main.current) return;
    return attachSwipeBack(main.current, () => ((history.state as { idx?: number } | null)?.idx ?? 0) > 0, isLayerOpen);
  }, [phone]);

  const open = (id: string) => {
    if (id !== path) navigate(id);
    else document.querySelector(".cx-canvas")?.scrollTo({ top: 0, behavior: "smooth" });
  };
  const current = VIEWS.find((v) => v.id !== "/" && path.startsWith(v.id))?.id ?? "/";

  return (
    <div className="cx-shell">
      {!phone && (
        <Sidebar
          title={<span className="brand"><Mark />Planium</span>}
          active={current}
          onSelect={open}
          sections={[{ items: VIEWS.filter((v) => v.id !== "/settings") }]}
          footer={
            <button type="button" className="cx-nav" aria-current={current === "/settings" ? "page" : undefined} onClick={() => open("/settings")}>
              <Icon name="sliders" size={16} />
              <span className="cx-nav__label">Settings</span>
            </button>
          }
        />
      )}
      <main className="cx-main" ref={main}>
        <View path={path} />
      </main>
      {phone && <PhoneBar items={VIEWS} active={current} onSelect={open} />}
    </div>
  );
}
