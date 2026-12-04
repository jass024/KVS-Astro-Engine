// Export the charts on screen as one PNG image. The SVGs are copied with their computed
// colours and fonts written inline, so the picture matches the screen (light or dark theme).

export interface ExportChart {
  caption: string;
  svg: SVGSVGElement;
}

export interface ExportOptions {
  title: string;
  subtitle: string;
  footer: string;
  charts: ExportChart[];
}

const STYLE_PROPS = [
  "fill", "fill-opacity", "stroke", "stroke-width", "font-family", "font-size", "font-weight",
  "text-anchor", "text-decoration", "letter-spacing", "opacity",
];

/** A self-contained copy of an SVG, with every element's computed style written into it. */
function inlineSvg(svg: SVGSVGElement, size: number): string {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  const live = [svg, ...svg.querySelectorAll<SVGElement>("*")];
  const dead = [copy, ...copy.querySelectorAll<SVGElement>("*")];
  live.forEach((element, i) => {
    const computed = getComputedStyle(element);
    dead[i].setAttribute("style", STYLE_PROPS.map((p) => `${p}:${computed.getPropertyValue(p)}`).join(";"));
    dead[i].removeAttribute("class");
  });
  copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  copy.setAttribute("width", String(size));
  copy.setAttribute("height", String(size));
  return new XMLSerializer().serializeToString(copy);
}

function loadImage(svgText: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(new Blob([svgText], { type: "image/svg+xml;charset=utf-8" }));
    const image = new Image();
    image.onload = () => { URL.revokeObjectURL(url); resolve(image); };
    image.onerror = () => { URL.revokeObjectURL(url); reject(new Error("The chart could not be drawn as an image.")); };
    image.src = url;
  });
}

/** Draw the charts side by side with a title, and return a PNG. */
export async function chartsToPng(options: ExportOptions): Promise<Blob> {
  const root = getComputedStyle(document.documentElement);
  const colour = (name: string, fallback: string) => root.getPropertyValue(name).trim() || fallback;
  const background = colour("--panel", "#fffcf6");
  const ink = colour("--ink", "#2e2219");
  const muted = colour("--muted", "#7a6a58");
  const accent = colour("--accent", "#7b2433");

  const size = 600;
  const gap = 36;
  const pad = 44;
  const top = 128;
  const n = options.charts.length;
  const width = pad * 2 + n * size + (n - 1) * gap;
  const height = top + size + 96;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser cannot draw images.");
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, width, 8);

  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = ink;
  ctx.font = "600 34px Georgia, 'Times New Roman', serif";
  ctx.fillText(options.title, pad, 58);
  ctx.fillStyle = muted;
  ctx.font = "20px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(options.subtitle, pad, 90);

  const images = await Promise.all(options.charts.map((c) => loadImage(inlineSvg(c.svg, size))));
  images.forEach((image, i) => {
    const x = pad + i * (size + gap);
    ctx.drawImage(image, x, top, size, size);
    ctx.fillStyle = ink;
    ctx.font = "600 21px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(options.charts[i].caption, x + size / 2, top + size + 36);
    ctx.textAlign = "left";
  });

  ctx.fillStyle = muted;
  ctx.font = "16px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(options.footer, pad, height - 22);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("The image could not be made."))), "image/png");
  });
}

/** Save a blob as a file through the browser's normal download. */
export function saveBlob(blob: Blob, fileName: string): void {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

/** A safe file name from a chart name. */
export function fileNameFor(name: string): string {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "chart";
  return `${base}-charts.png`;
}
