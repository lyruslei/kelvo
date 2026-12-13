import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = new URL("../", import.meta.url);
const SKY = "#F2D6A8";
const scene = `<rect width="512" height="512" fill="${SKY}"/><g transform="scale(5.12)"><circle cx="60" cy="37" r="17" fill="#E0762F"/><path d="M0 78C14 66 24 47 36 38C47 46 55 62 66 68C77 60 88 58 100 64V100H0Z" fill="#8A5A3C"/><path d="M0 88C18 78 34 76 50 82C68 88 84 80 100 78V100H0Z" fill="#4A3226"/><path d="M36 38C30 42 26 48 22 54C28 52 31 57 36 53C40 57 44 53 49 54C45 47 41 41 36 38Z" fill="#F7EBD3"/></g>`;
const svg = (rounded) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${rounded ? `<clipPath id="r"><rect width="512" height="512" rx="112"/></clipPath><g clip-path="url(#r)">${scene}</g>` : scene}</svg>`;

writeFileSync(new URL("src/app/icon.svg", root), svg(true) + "\n");
const square = Buffer.from(svg(false));
for (const [path, px] of [["src/app/apple-icon.png", 180], ["public/icon-192.png", 192], ["public/icon-512.png", 512]]) {
  await sharp(square).resize(px, px).flatten({ background: SKY }).png().toFile(fileURLToPath(new URL(path, root)));
  console.log(`wrote ${path} (${px}px)`);
}
