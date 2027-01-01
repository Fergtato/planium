import type { Part } from "../../shared/plan.ts";
import { box, cyl, dim, fronts, glass, hi, item, legs, row, U, under, type Raw } from "./kit.ts";

const posts = (d: number, z: number, h: number, inset = 60): Part[] =>
  [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => box(i * 245, j * (d / 2 - inset), z, 20, 30, h, { ...dim, no2d: true }));

/** A closed rack: frame, side panels, vented roof, units inside. */
function rack(id: string, units: number, w: number, d: number, h: number, tags: string): Raw {
  const base = 90, roof = 60;
  return item(id, `Server rack ${units}U`, w, d, h, [
    box(0, 0, 0, w, d, base, dim), box(0, 0, h - roof, w, d, roof, hi),
    box(-w / 2 + 10, 0, base, 20, d, h - base - roof, under), box(w / 2 - 10, 0, base, 20, d, h - base - roof, under),
    ...posts(d, base, h - base - roof),
    ...row(3, w * 0.7, (x) => cyl(x, 0, h - 8, 130, 8, dim)),
  ], { tags, back: true, rack: { z: base + 10, units }, tops: [h] });
}
const gear = (id: string, name: string, units: number, d: number, face: Part[], tags = ""): Raw =>
  item(id, name, 483, d, Math.round(units * U) - 1, [box(0, -5, 0, 440, d - 10, Math.round(units * U) - 1, dim), box(0, d / 2 - 5, 0, 483, 10, Math.round(units * U) - 1, hi), ...face], { on: "top", units, tags: `rack mount ${units}u ${tags}` });
const ports = (n: number, z: number, d: number, w = 380): Part[] => row(n, w, (x, _i, s) => box(x, d / 2 - 1, z, s * 0.7, 2, 11, under));
const bays = (cols: number, rows: number, u: number, d: number): Part[] => fronts(430, d, 4, u * U - 9, cols, rows, under).map((p) => ({ ...p, d: 4, y: d / 2 - 2 }));

/** One unit in a full rack: its height and a plain face. The model has the detail. */
type Fill = [units: number, tone: Part["tone"]];
function full(id: string, name: string, units: number, w: number, d: number, h: number, base: number, fill: Fill[], frame: Part[], tags: string, x: Partial<Raw> = {}): Raw {
  let at = base;
  const gear: Part[] = fill.map(([u, tone]) => { const z = at; at += u * U; return box(0, 0, z, Math.min(483, w - 40), d - 130, u * U - 2, { tone, no2d: true }); });
  return item(id, name, w, d, h, [...frame, ...gear], { tags: `homelab server rack ${units}u ${tags}`, back: true, tops: [h], ...x });
}
const closed = (w: number, d: number, h: number): Part[] => [
  box(0, 0, 0, w, d, 90, dim), box(0, 0, h - 60, w, d, 60, hi), box(-w / 2 + 10, 0, 90, 20, d, h - 150, under), box(w / 2 - 10, 0, 90, 20, d, h - 150, under), ...posts(d, 90, h - 150), ...row(3, w * 0.7, (x) => cyl(x, 0, h - 8, 130, 8, dim)),
];
const open = (w: number, d: number, h: number, t: number): Part[] => [
  ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => box(i * (w / 2 - t / 2), j * (d / 2 - 25), 0, t, 50, h)),
  ...[-1, 1].flatMap((i) => [box(i * (w / 2 - t / 2), 0, 0, t, d, 40), box(i * (w / 2 - t / 2), 0, h - 40, t, d - 100, 40)]),
  ...[-1, 1].flatMap((j) => [box(0, j * (d / 2 - 25), 0, w - t * 2, 50, 40), box(0, j * (d / 2 - 25), h - 40, w - t * 2, 50, 40)]),
];

export const homelab: Raw[] = [
  full("full-rack-42u", "Server rack 42U", 42, 600, 1000, 2055, 100, [[3, "dim"], [3, "dim"], [4, "hi"], [4, "hi"], [4, "hi"], [2, "hi"], [2, "hi"], [2, "hi"], [2, "hi"], [1, "hi"], [1, "hi"], [1, "hi"], [1, undefined], [2, undefined], [4, "hi"], [1, undefined], [1, "dim"], [1, "hi"], [1, "dim"], [1, "hi"], [1, undefined]], closed(600, 1000, 2055), "cabinet full height data centre"),
  full("full-rack-24u", "Server rack 24U", 24, 600, 1000, 1255, 100, [[3, "dim"], [4, "hi"], [4, "hi"], [2, "hi"], [2, "hi"], [1, "hi"], [1, "hi"], [1, undefined], [2, undefined], [1, "dim"], [1, "hi"], [1, "dim"], [1, "hi"]], closed(600, 1000, 1255), "cabinet half height"),
  full("full-rack-18u", "Server rack 18U", 18, 600, 800, 985, 100, [[2, "dim"], [4, "hi"], [2, "hi"], [2, "hi"], [1, "hi"], [1, "hi"], [2, undefined], [1, "dim"], [1, "hi"], [1, "dim"], [1, "hi"]], closed(600, 800, 985), "cabinet"),
  full("full-rack-12u", "Server rack 12U", 12, 600, 800, 720, 100, [[2, "dim"], [4, "hi"], [2, "hi"], [1, "hi"], [1, "dim"], [1, "hi"], [1, "hi"]], closed(600, 800, 720), "cabinet small"),
  full("full-rack-open-25u", "Open frame rack 25U", 25, 540, 760, 1230, 60, [[3, "dim"], [4, "hi"], [4, "hi"], [2, "hi"], [2, "hi"], [1, "hi"], [1, "hi"], [2, undefined], [1, undefined], [1, "dim"], [1, "hi"], [1, "dim"], [1, "hi"]], open(540, 760, 1230, 40), "open frame"),
  full("full-rack-open-12u", "Open frame rack 12U", 12, 520, 560, 640, 40, [[2, "dim"], [4, "hi"], [2, "hi"], [1, "hi"], [1, "dim"], [1, "hi"], [1, "hi"]], open(520, 560, 640, 30), "desktop small"),
  full("full-rack-wall-9u", "Wall rack 9U", 9, 600, 450, 500, 40, [[2, "dim"], [1, undefined], [2, "hi"], [1, undefined], [1, "dim"], [1, "hi"], [1, "hi"]], [box(0, -5, 0, 600, 440, 500, hi), box(0, 220, 25, 550, 10, 450, glass), cyl(0, 0, 499, 140, 1, dim)], "network cabinet comms", { on: "wall", z: 1500, back: undefined }),
  item("rack-10in", "Mini rack 10 inch 8U", 280, 260, 400, [...legs(280, 260, 400, 20, 0, {}), box(0, 0, 0, 240, 220, 12), box(0, 0, 388, 240, 220, 12), ...[80, 170, 260].map((z) => box(0, 10, z, 236, 200, 40, hi))], { on: "top", tags: "homelab rackmate minilab raspberry pi", tops: [400] }),
  item("ups-tower", "Tower UPS", 170, 440, 230, [box(0, 0, 0, 170, 440, 230), box(0, 219, 150, 110, 2, 50, under)], { tags: "battery apc backup power", back: true }),
  item("synology-4bay", "Synology DS923+", 199, 223, 166, [box(0, -4, 0, 199, 215, 166), ...row(4, 180, (x, _i, s) => box(x, 107, 10, s - 6, 8, 135, hi))], { on: "top", tags: "nas storage homelab 4 bay" }),
  item("nas-8bay", "Desktop NAS, 8 bays", 343, 243, 166, [box(0, -4, 0, 343, 235, 166), ...row(8, 320, (x, _i, s) => box(x, 117, 10, s - 6, 8, 135, hi))], { on: "top", tags: "storage homelab" }),
  item("mini-pc", "Mini PC", 117, 112, 40, [box(0, 0, 0, 117, 112, 40, hi), cyl(0, 0, 40 - 1, 70, 1, dim)], { on: "top", tags: "nuc homelab proxmox node" }),
  item("tiny-pc", "Tiny desktop PC", 179, 183, 35, [box(0, 0, 0, 179, 183, 35, hi)], { on: "top", tags: "thinkcentre optiplex micro elitedesk 1 litre homelab" }),
  item("pi", "Raspberry Pi in a case", 95, 70, 30, [box(0, 0, 0, 95, 70, 30, hi)], { on: "top", tags: "raspberry pi sbc homelab" }),
  item("router", "Wi-Fi router", 240, 150, 180, [box(0, 0, 0, 240, 150, 35), ...[-100, 0, 100].map((x) => box(x, -65, 35, 16, 12, 145))], { on: "top", tags: "network" }),
  item("access-point", "Ceiling access point", 220, 220, 48, [cyl(0, 0, 0, 220, 48, hi), cyl(0, 0, 0, 110, 2, under)], { on: "ceiling", tags: "wifi unifi network" }),
];

/** What racks used to be built from. Not offered any more, but plans that have them keep them. */
export const retired: Raw[] = [
  rack("rack-42u", 42, 600, 1000, 2055, "homelab server cabinet full height data centre"),
  rack("rack-32u", 32, 600, 1000, 1610, "homelab server cabinet"),
  rack("rack-24u", 24, 600, 1000, 1255, "homelab server cabinet half height"),
  rack("rack-18u", 18, 600, 800, 985, "homelab server cabinet"),
  rack("rack-12u", 12, 600, 800, 720, "homelab server cabinet small"),
  item("rack-open-25u", "Open frame rack 25U", 540, 760, 1230, [
    ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => box(i * 250, j * 355, 0, 40, 50, 1230)),
    ...[-1, 1].flatMap((i) => [box(i * 250, 0, 0, 40, 760, 40), box(i * 250, 0, 1190, 40, 660, 40)]),
    ...[-1, 1].flatMap((j) => [box(0, j * 355, 0, 460, 50, 40), box(0, j * 355, 1190, 460, 50, 40)]),
  ], { tags: "homelab server open frame", back: true, rack: { z: 60, units: 25 } }),
  item("rack-open-12u", "Open frame rack 12U", 520, 560, 640, [
    ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => box(i * 245, j * 255, 0, 30, 50, 640)),
    ...[-1, 1].flatMap((j) => [box(0, j * 255, 0, 460, 50, 30), box(0, j * 255, 610, 460, 50, 30)]),
    ...[-1, 1].map((i) => box(i * 245, 0, 610, 30, 460, 30)),
  ], { tags: "homelab desktop", back: true, rack: { z: 40, units: 12 } }),
  item("rack-wall-9u", "Wall rack 9U", 600, 450, 500, [box(0, -5, 0, 600, 440, 500, hi), box(0, 220, 25, 550, 10, 450, glass), cyl(0, 0, 499, 140, 1, dim)], { on: "wall", z: 1500, tags: "homelab network cabinet comms", rack: { z: 40, units: 9 } }),
  gear("server-1u", "Rack server 1U", 1, 700, bays(4, 1, 1, 700), "dell poweredge hp proliant"),
  gear("server-2u", "Rack server 2U", 2, 720, bays(4, 3, 2, 720), "dell poweredge hp proliant"),
  gear("server-4u", "Rack server 4U", 4, 650, bays(8, 3, 4, 650), "gpu storage chassis"),
  gear("jbod-4u", "Disk shelf 4U", 4, 600, bays(6, 4, 4, 600), "jbod storage netapp"),
  gear("nas-2u", "Rack NAS 2U", 2, 550, bays(4, 2, 2, 550), "storage synology"),
  item("udm-pro", "UniFi Dream Machine Pro", 442, 286, 44, [box(0, 0, 0, 442, 286, 44, hi), ...ports(11, 10, 286, 260), box(-190, 142, 14, 34, 2, 20, under)], { on: "top", units: 1, tags: "rack ubiquiti router gateway 1u" }),
  gear("switch-24", "Network switch, 24 ports", 1, 285, [...ports(12, 8, 285), ...ports(12, 24, 285)], "ethernet poe"),
  gear("switch-48", "Network switch, 48 ports", 1, 400, [...ports(24, 8, 400, 420), ...ports(24, 24, 400, 420)], "ethernet poe"),
  gear("patch-24", "Patch panel, 24 ports", 1, 110, ports(24, 16, 110, 430), "keystone cat6"),
  gear("ups-2u", "Rack UPS 2U", 2, 480, [box(0, 239, 30, 120, 2, 40, under)], "battery apc backup power"),
  gear("pdu-1u", "Power strip 1U", 1, 90, ports(8, 14, 90, 360), "pdu sockets"),
  gear("shelf-1u", "Rack shelf 1U", 1, 400, [], "tray"),
];
