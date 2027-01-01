/** Tools only a floor planner has. Drawn like Hexium's icons: 24 grid, 1.5 line, square ends. */
const PATHS = {
  wall: "M4 20V4h16 M8 20V8h12 M4 20h4 M20 4v4 M4 14h4 M14 4v4",
  room: "M4 5h16v14H4z M7 8h10v8H7z",
  door: "M4 20h4 M8 20V5a15 15 0 0 1 12 15 M20 20h1",
  window: "M4 9h16v6H4z M4 12h16 M12 9v6",
  stairs: "M4 20v-4h4v-4h4V8h4V4h4",
  roof: "M3 13l9-7 9 7 M6 12v7h12v-7",
  area: "M4 9l9-5 7 6-3 9-10 1z M9 11h5 M9 14h6",
  deck: "M3 9l9-4 9 4-9 4z M3 9v3l9 4 9-4V9 M6 14v6 M18 14v6",
  cut: "M4 20V8h8 M4 20h8 M12 3v18 M15 8h5v12h-5 M15 12h5 M15 16h5",
  open: "M5 20V4h14v16 M5 4l8 3v16l-8-3 M10 13v2",
  measure: "M3 15L15 3l6 6L9 21z M7 11l2 2 M10 8l3 3 M13 5l2 2",
  label: "M5 6h14 M12 6v13 M9 19h6",
  magnet: "M6 4v8a6 6 0 0 0 12 0V4h-4v8a2 2 0 0 1-4 0V4z M6 8h4 M14 8h4",
  dims: "M4 7v10 M20 7v10 M4 12h16 M7 9l-3 3 3 3 M17 9l3 3-3 3",
  turn: "M19 12a7 7 0 1 1-2-5 M19 4v4h-4",
  flip: "M12 4v16 M9 7L4 17h5z M15 7l5 10h-5z",
  lift: "M4 18l8 3 8-3-8-3z M4 12l8 3 8-3-8-3z M4 6l8 3 8-3-8-3z",
  walk: "M12 3.5a1.8 1.8 0 1 0 0 3.6a1.8 1.8 0 1 0 0-3.6z M12 8.5v6 M12 14.500l-3 6 M12 14.500l3 6 M8 12l4-3 4 3",
  iso: "M12 3l8 4.500v9L12 21l-8-4.500v-9z M12 12l8-4.500 M12 12v9 M12 12L4 7.500",
  orbit: "M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8z M20.500 9.500c1.500 2.500-1.500 5.500-6.500 7s-10 .5-10.500-2 M3.500 14.500c-1.500-2.500 1.500-5.500 6.500-7s10-.5 10.500 2",
  top: "M4 7h16v13H4z M4 13h7 M11 7v6 M12 2v2 M9 3l3 2 3-2",
  walls: "M4 19V9l8-4 8 4v10 M4 19h16 M4 14h16",
  accent: "M12 3.500c3.500 4.500 5.500 7.200 5.500 10.500a5.500 5.500 0 0 1-11 0c0-3.300 2-6 5.500-10.500z M9.500 14.500a2.500 2.500 0 0 0 2.500 2.500",
  camera: "M4 8h4l1.500-3h5L16 8h4v11H4z M12 10a3.250 3.250 0 1 0 0 6.500a3.250 3.250 0 1 0 0-6.500z",
  spark: "M12 4l1.800 5.200L19 11l-5.200 1.800L12 18l-1.800-5.200L5 11l5.200-1.800z M19 16v4 M17 18h4",
} as const;
export type ToolIconName = keyof typeof PATHS;
export const ToolIcon = ({ name, size = 18 }: { name: ToolIconName; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="square" strokeLinejoin="miter" aria-hidden><path d={PATHS[name]} /></svg>
);
