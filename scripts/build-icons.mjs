// Regenerates every app icon from the one source mark, src/assets/plate-mark.svg:
//
//   npm run build:icons
//
// Emits into public/:
//   favicon.svg           the mark itself, for browser tabs
//   apple-touch-icon.png  180px, iOS home screen (iOS rounds the corners itself)
//   icon-192.png          192px, web app manifest
//   icon-512.png          512px, web app manifest
//   icon-maskable-512.png 512px with the mark inside Android's safe zone, so a
//                         circle or squircle mask never clips the plate
//
// resvg renders in pure Node, so the PNGs come out the same on any machine.
import fs from "node:fs";
import { Resvg } from "@resvg/resvg-js";

const ROOT = new URL("../", import.meta.url).pathname;
const mark = fs.readFileSync(ROOT + "src/assets/plate-mark.svg", "utf8");

// Home-screen icons fill the whole square: the OS applies its own rounding,
// and a transparent corner would show as a black or white notch.
const square = mark.replace('rx="15" fill="url(#pm-bg)"', 'rx="0" fill="url(#pm-bg)"');

// Maskable icons keep everything important inside the centre 80% circle.
const maskable = square.replace(
  /(<rect x="9"[\s\S]*<\/svg>)/,
  (inner) => `<g transform="translate(32 32) scale(0.76) translate(-32 -32)">${inner.replace("</svg>", "")}</g></svg>`,
);

const png = (svg, size, out) => {
  const data = new Resvg(svg, { fitTo: { mode: "width", value: size } }).render().asPng();
  fs.writeFileSync(ROOT + "public/" + out, data);
  console.log(out.padEnd(22), `${size}px`, `${(data.length / 1024).toFixed(1)} KB`);
};

fs.writeFileSync(ROOT + "public/favicon.svg", mark);
console.log("favicon.svg".padEnd(22), "copied");
png(square, 180, "apple-touch-icon.png");
png(square, 192, "icon-192.png");
png(square, 512, "icon-512.png");
png(maskable, 512, "icon-maskable-512.png");
