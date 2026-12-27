import qrcode from "qrcode-generator";

/** A QR code as one SVG path. Always black on white, whatever the theme, so phones can read it. */
export default function QrCode({ text, size = 184 }: { text: string; size?: number }) {
  const qr = qrcode(0, "M");
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount(), quiet = 4, box = n + quiet * 2;
  let d = "";
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c + quiet} ${r + quiet}h1v1h-1z`;
  return (
    <svg className="pl-qr" width={size} height={size} viewBox={`0 0 ${box} ${box}`} role="img" aria-label="QR code for your authenticator app" shapeRendering="crispEdges">
      <rect width={box} height={box} fill="white" /><path d={d} fill="black" />
    </svg>
  );
}
