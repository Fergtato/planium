import { useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Button, Icon, type IconName } from "hexium";

interface Toast { id: number; text: string; icon: IconName; action?: { label: string; run: () => void } }
let current: Toast | null = null, timer: ReturnType<typeof setTimeout> | undefined, next = 1;
const listeners = new Set<() => void>();
const set = (t: Toast | null) => { current = t; listeners.forEach((f) => f()); };

/** One line that confirms something, or offers Undo. A new one replaces the last. */
export function toast(text: string, opts: { icon?: IconName; action?: Toast["action"] } = {}) {
  clearTimeout(timer);
  const t = { id: next++, text, icon: opts.icon ?? "check", action: opts.action } satisfies Toast;
  set(t);
  timer = setTimeout(() => current === t && set(null), opts.action ? 9000 : 4000);
}

export function Toasts() {
  const t = useSyncExternalStore((f) => { listeners.add(f); return () => listeners.delete(f); }, () => current);
  return createPortal(
    <div role="status">
      {t && (
        <div key={t.id} className="cx-toast cx-floating">
          <span className="cx-toast__icon"><Icon name={t.icon} size={16} /></span>
          <span className="cx-toast__text">{t.text}</span>
          {t.action && <Button size="sm" variant="ghost" onClick={() => { t.action!.run(); set(null); }}>{t.action.label}</Button>}
        </div>
      )}
    </div>,
    document.body,
  );
}
