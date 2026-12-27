import { itemDefSchema, planSchema, type ItemDef, type Plan, type PlanFull, type PlanInfo } from "../shared/plan.ts";
import { api, saveFile } from "./api";
import { thumbOf } from "./thumb.ts";

/** A plan as a file: `.planium`. A backup is the same with many plans. */
export const savePlanFile = (name: string, doc: Plan) => saveFile(JSON.stringify({ planium: 1, plans: [{ name, doc }] }), `${name}.planium`, "application/json");

export async function backUp(): Promise<number> {
  const list = await api<PlanInfo[]>("/plans"), items = await api<ItemDef[]>("/items");
  const plans: { name: string; doc: Plan }[] = [];
  for (const p of list) { const f = await api<PlanFull>(`/plans/${p.id}`); plans.push({ name: f.name, doc: f.doc }); }
  saveFile(JSON.stringify({ planium: 1, plans, items }), `Planium backup ${new Date().toISOString().slice(0, 10)}.planium`, "application/json");
  return plans.length;
}

/** Adds what's in a file as new plans. Nothing existing is replaced. */
export async function openFile(file: File): Promise<PlanInfo[]> {
  let raw: { planium?: unknown; plans?: unknown; items?: unknown };
  try { raw = JSON.parse(await file.text()); } catch { throw new Error("That isn't a Planium file."); }
  if (raw?.planium !== 1 || !Array.isArray(raw.plans)) throw new Error("That isn't a Planium file.");
  const plans = raw.plans.map((p: { name?: unknown; doc?: unknown }) => {
    const doc = planSchema.safeParse(p?.doc);
    if (!doc.success) throw new Error("That file is damaged, or was made by a newer Planium.");
    return { name: (typeof p.name === "string" && p.name.trim().slice(0, 100)) || "Untitled plan", doc: doc.data };
  });
  const made: PlanInfo[] = [];
  for (const p of plans) made.push(await api<PlanInfo>("/plans", { json: { ...p, thumb: thumbOf(p.doc) } }));
  for (const i of Array.isArray(raw.items) ? raw.items : []) { const d = itemDefSchema.safeParse(i); if (d.success && d.data.id.startsWith("my:")) await api(`/items/${d.data.id}`, { method: "PUT", json: d.data }); }
  return made;
}
