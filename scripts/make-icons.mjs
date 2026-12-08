import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = new URL("../", import.meta.url);
const BG = "#0A0A0A";
const YELLOW = "#FFC300";
const bubble = `<g transform="scale(5.12)"><g fill="${YELLOW}"><path d="M28 60 L24 87 L54 68Z"/><rect x="12" y="17" width="76" height="55" rx="24"/></g><g fill="${BG}"><rect x="34" y="41" width="32" height="7"/><rect x="31" y="31" width="8" height="27" rx="3"/><rect x="61" y="31" width="8" height="27" rx="3"/><rect x="23" y="36" width="6" height="17" rx="2.5"/><rect x="71" y="36" width="6" height="17" rx="2.5"/></g></g>`;
const svg = (rounded) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512"${rounded ? ' rx="112"' : ""} fill="${BG}"/>${bubble}</svg>`;

writeFileSync(new URL("src/app/icon.svg", root), svg(true) + "\n");
const square = Buffer.from(svg(false));
for (const [path, px] of [["src/app/apple-icon.png", 180], ["public/icon-192.png", 192], ["public/icon-512.png", 512]]) {
  await sharp(square).resize(px, px).flatten({ background: BG }).png().toFile(fileURLToPath(new URL(path, root)));
  console.log(`wrote ${path} (${px}px)`);
}
