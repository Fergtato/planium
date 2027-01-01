import { useEffect, useMemo, useState } from "react";
import { Button, Modal, Segmented, Toggle } from "hexium";
import type { Plan } from "../../shared/plan.ts";
import { saveFile } from "../api";
import { usePrefs } from "../prefs";
import { fetchModels } from "../three/model.ts";
import { modelFile, type ModelKind } from "./model.ts";
import { sheetToPdf } from "./pdf.ts";
import { drawSheet, SCALES, type Sheet } from "./sheet.ts";
import { pngSize } from "./size.ts";
import { sheetToSvg } from "./svg.ts";

const url = (svg: string) => URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));

/** The sheet as a picture. The drawing is made at its full size first, so lines and words stay sharp. */
async function png(s: Sheet, dpi: number): Promise<Blob> {
  const [w, h] = pngSize(s.w, s.h, dpi), src = url(sheetToSvg(s).replace(`width="${s.w}mm" height="${s.h}mm"`, `width="${w}" height="${h}"`)), img = new Image();
  try {
    img.src = src;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    const b = await new Promise<Blob | null>((r) => c.toBlob(r, "image/png"));
    if (!b) throw new Error();
    return b;
  } finally { URL.revokeObjectURL(src); }
}

export default function ExportDialog({ plan, floor, name, onClose, onFile }: { plan: Plan; floor: string; name: string; onClose: () => void; onFile: () => void }) {
  const { units } = usePrefs(), many = plan.floors.length > 1, f = plan.floors.find((x) => x.id === floor)!;
  const [what, setWhat] = useState("drawing"), [format, setFormat] = useState("pdf"), [dpi, setDpi] = useState(300), [scale, setScale] = useState(100), [look, setLook] = useState<"white" | "dark">("white");
  const [dims, setDims] = useState(true), [items, setItems] = useState(true), [names, setNames] = useState(true), [model, setModel] = useState<ModelKind>("glb"), [all, setAll] = useState(true), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const sheet = useMemo(() => drawSheet(plan, floor, { scale, paper: "auto", dims, items, names, look, units, title: name }), [plan, floor, scale, dims, items, names, look, units, name]);
  const [picture, setPicture] = useState("");
  useEffect(() => { const u = url(sheetToSvg(sheet)); setPicture(u); return () => URL.revokeObjectURL(u); }, [sheet]);
  const file = many ? `${name}, ${f.name}` : name;
  const save = async () => {
    setError(""); setBusy(true);
    try {
      if (what === "file") onFile();
      else if (what === "model") saveFile(modelFile(plan, model, all ? undefined : floor, model === "glb" ? await fetchModels(plan.floors.flatMap((x) => (all || x.id === floor ? x.items.map((i) => i.def) : []))) : undefined), `${all ? name : file}.${model}`);
      else if (format === "pdf") saveFile(sheetToPdf(sheet), `${file}.pdf`, "application/pdf");
      else if (format === "svg") saveFile(sheetToSvg(sheet), `${file}.svg`, "image/svg+xml");
      else saveFile(await png(sheet, dpi), `${file}.png`);
      onClose();
    } catch { setError("Couldn't make that file. Try another format."); setBusy(false); }
  };
  return (
    <Modal open onClose={onClose} title="Export" size={what === "drawing" ? "lg" : "sm"} footer={<Button variant="primary" icon="download" disabled={busy} onClick={() => void save()}>Save file</Button>}>
      <div className="auth-form">
        <Segmented aria-label="What to export" value={what} onChange={setWhat} options={[{ value: "drawing", label: "Drawing" }, { value: "model", label: "3D model" }, { value: "file", label: "Planium file" }]} />
        {what === "drawing" && <div className="pl-export">
          <div className="pl-export__look">{picture && <img src={picture} alt={`${name} at 1:${scale}`} />}</div>
          <div className="pl-export__form">
            <div><Segmented size="sm" aria-label="Format" value={format} onChange={setFormat} options={[{ value: "pdf", label: "PDF" }, { value: "svg", label: "SVG" }, { value: "png", label: "PNG" }]} />{format === "png" && <><Segmented size="sm" aria-label="Sharpness" value={String(dpi)} onChange={(v) => setDpi(Number(v))} options={[{ value: "300", label: "300 dpi" }, { value: "600", label: "600 dpi" }]} /><p>{pngSize(sheet.w, sheet.h, dpi).map((v) => v.toLocaleString("en-GB")).join(" × ")} pixels</p></>}</div>
            <div>
              <Segmented size="sm" aria-label="Scale" value={String(scale)} onChange={(v) => setScale(Number(v))} options={SCALES.map((s) => ({ value: String(s), label: `1:${s}` }))} />
              {sheet.fits ? <p>Fits on {sheet.paper}. Print it at 100% to keep the scale.</p> : <p className="is-wrong" role="status">Too big for A0 at 1:{scale}. Choose a smaller scale.</p>}
            </div>
            <div><Segmented size="sm" aria-label="Paper" value={look} onChange={(v) => setLook(v as "white" | "dark")} options={[{ value: "white", label: "White" }, { value: "dark", label: "Dark" }]} /></div>
            <div><Toggle label="Dimensions" checked={dims} onChange={setDims} /><Toggle label="Room names" checked={names} onChange={setNames} /><Toggle label="Items" checked={items} onChange={setItems} /></div>
          </div>
        </div>}
        {what === "model" && <div className="pl-export__form">
          <div>
            <Segmented aria-label="Format" value={model} onChange={(v) => setModel(v as ModelKind)} options={[{ value: "glb", label: "GLB" }, { value: "obj", label: "OBJ" }, { value: "stl", label: "STL" }]} />
            <p>{model === "glb" ? "For Blender, web viewers and most 3D apps, with every item in full detail. True size, in metres." : model === "obj" ? "For older 3D apps, with items as simple shapes. True size, in metres." : "For CAD and slicers, with items as simple shapes. True size, in millimetres: 1% makes a 1:100 model."}</p>
          </div>
          {many && <div><Segmented size="sm" aria-label="Floors" value={all ? "all" : "one"} onChange={(v) => setAll(v === "all")} options={[{ value: "all", label: "Whole building" }, { value: "one", label: f.name }]} /></div>}
        </div>}
        {what === "file" && <div className="pl-export__form"><p>Everything in this plan, to keep safe or open in another Planium. Open it from the Plans page.</p></div>}
        {error && <p className="auth-error" role="alert">{error}</p>}
      </div>
    </Modal>
  );
}
