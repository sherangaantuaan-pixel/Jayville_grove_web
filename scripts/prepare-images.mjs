/**
 * Image pipeline — run with `npm run images`.
 *
 * Everything is pre-optimised at BUILD time so the live site never converts images on request
 * (on-demand AVIF conversion was measured at 0.6–3 s per image on first view).
 *
 * - Reads the original villa photographs from /Images (never modified).
 * - Writes responsive WebP variants for every display width (src/lib/image-widths.json) to /public/img/…,
 *   (plus AVIF siblings served via <picture>), EXIF/GPS stripped, with XMP credit/copyright (or the IPTC AI-generated tag for illustrations).
 *   The custom next/image loader (src/lib/image-loader.ts) maps each request to one of these static files.
 * - Processes illustrative experience imagery from /assets/experiences.
 * - Crops the palm-and-V mark from the official logo (no cut-out, background preserved).
 * - Builds favicons and Open Graph share images.
 * - Writes dimensions + blur placeholders to src/data/*.generated.json.
 */
import sharp from "sharp";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const p = (...s) => path.join(root, ...s);
const MAX = 2400;
const WIDTHS = JSON.parse(await fs.readFile(p("src/lib/image-widths.json"), "utf8"));
// ONLY_WIDTHS=560 npm run images  → generate just the listed widths (e.g. after adding a width), keeping existing files.
const ONLY = process.env.ONLY_WIDTHS ? process.env.ONLY_WIDTHS.split(",").map(Number) : null;
const TARGET_WIDTHS = ONLY ? WIDTHS.filter((w) => ONLY.includes(w)) : WIDTHS;

async function ensure(dir) {
  await fs.mkdir(dir, { recursive: true });
}

async function blur(input) {
  const buf = await sharp(input).resize(16, 16, { fit: "inside" }).jpeg({ quality: 50 }).toBuffer();
  return `data:image/jpeg;base64,${buf.toString("base64")}`;
}

const esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * XMP metadata embedded in each web master (the files referenced by the sitemap and structured data).
 * Real photographs carry credit + copyright; AI illustrations carry the IPTC "trainedAlgorithmicMedia"
 * digital source type, which Google and other platforms use to label AI-generated imagery.
 */
function xmp({ description, ai }) {
  const source = ai
    ? "<Iptc4xmpExt:DigitalSourceType>http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia</Iptc4xmpExt:DigitalSourceType>"
    : "<Iptc4xmpExt:DigitalSourceType>http://cv.iptc.org/newscodes/digitalsourcetype/digitalCapture</Iptc4xmpExt:DigitalSourceType>";
  const credit = ai ? "AI-generated illustration for Jay Ville Grove" : "Jay Ville Grove";
  return `<?xpacket begin="\ufeff" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
<rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:photoshop="http://ns.adobe.com/photoshop/1.0/" xmlns:Iptc4xmpExt="http://iptc.org/std/Iptc4xmpExt/2008-02-29/" xmlns:xmpRights="http://ns.adobe.com/xap/1.0/rights/">
<dc:description><rdf:Alt><rdf:li xml:lang="x-default">${esc(description)}</rdf:li></rdf:Alt></dc:description>
<dc:rights><rdf:Alt><rdf:li xml:lang="x-default">© Jay Ville Grove</rdf:li></rdf:Alt></dc:rights>
<dc:creator><rdf:Seq><rdf:li>${credit}</rdf:li></rdf:Seq></dc:creator>
<photoshop:Credit>${credit}</photoshop:Credit>
<xmpRights:Marked>True</xmpRights:Marked>
${source}
</rdf:Description></rdf:RDF></x:xmpmeta>
<?xpacket end="w"?>`;
}

/**
 * Writes `${outBase}-${w}.webp` for every configured width. `input` is a buffer or path already
 * cropped/oriented; widths larger than the source are written at source size so every URL exists.
 */
async function variants(input, outBase, meta, { maxWidth = MAX, avifQ, webpQ } = {}) {
  const base = await sharp(input, { failOn: "none" }).rotate().resize(maxWidth, maxWidth, { fit: "inside", withoutEnlargement: true }).toBuffer();
  const info = await sharp(base).metadata();
  await ensure(path.dirname(outBase));
  await Promise.all(
    TARGET_WIDTHS.map(async (w) => {
      const resized = sharp(base).resize({ width: Math.min(w, info.width), withoutEnlargement: true });
      const withMeta = (img) => (meta && w >= 640 ? img.withXmp(xmp(meta)) : img);
      // WebP: universal fallback. AVIF: ~35–40% smaller on foliage-heavy photos, served to supporting browsers.
      await withMeta(resized.clone()).webp({ quality: webpQ ?? (w <= 828 ? 74 : 66), effort: 5, smartSubsample: true }).toFile(`${outBase}-${w}.webp`);
      await withMeta(resized.clone()).avif({ quality: avifQ ?? (w <= 828 ? 58 : 50), effort: 4, chromaSubsampling: "4:2:0" }).toFile(`${outBase}-${w}.avif`);
    }),
  );
  return { width: info.width, height: info.height, blurDataURL: await blur(base) };
}

async function villa() {
  const manifest = JSON.parse(await fs.readFile(p("src/data/photo-manifest.json"), "utf8"));
  const meta = {};
  for (const photo of manifest.photos) {
    meta[photo.slug] = await variants(p("Images", photo.file), p("public/img/villa", photo.slug), {
      description: `${photo.alt}. Jay Ville Grove, Gampaha, Sri Lanka.`,
      ai: false,
    });
    process.stdout.write(".");
  }
  await fs.writeFile(p("src/data/photo-meta.generated.json"), JSON.stringify(meta, null, 2));
  console.log(`\nvilla: ${manifest.photos.length} photos`);
}

async function experiences() {
  const dir = p("assets/experiences");
  let files = [];
  try {
    files = (await fs.readdir(dir)).filter((f) => /\.(png|jpe?g|webp)$/i.test(f));
  } catch {
    console.log("experiences: no /assets/experiences folder, skipped");
    return;
  }
  const meta = {};
  for (const f of files) {
    const slug = f.replace(/\.[^.]+$/, "");
    meta[slug] = await variants(path.join(dir, f), p("public/img/experiences", slug), {
      description: `Illustrative AI-generated image (${slug.replace(/-/g, " ")}) — not a photograph taken at Jay Ville Grove.`,
      ai: true,
    });
  }
  await fs.writeFile(p("src/data/experience-image-meta.generated.json"), JSON.stringify(meta, null, 2));
  console.log(`experiences: ${files.length} images`);
}

/** Finds the bounding box of the palm/V mark (rows above the lettering) in the flattened logo. */
async function brand() {
  const src = p("brand/jay-ville-grove-logo-original.jpg");
  await ensure(p("public/brand"));
  // Web copy: same artwork, empty ivory margins trimmed to an even border (no redraw, no cut-out).
  await sharp(src)
    .trim({ background: "#edead7", threshold: 28 })
    .extend({ top: 36, bottom: 36, left: 48, right: 48, background: { r: 237, g: 234, b: 215 } })
    .jpeg({ quality: 95, chromaSubsampling: "4:4:4" })
    .toFile(p("public/brand/jay-ville-grove-logo.jpg"));

  const { data, info } = await sharp(src).raw().toBuffer({ resolveWithObject: true });
  const ink = (x, y) => {
    const i = (y * info.width + x) * info.channels;
    return data[i] < 200 || data[i + 2] < 170; // anything clearly darker/more saturated than the ivory ground
  };
  // Mark occupies the upper part; mark ends ~y=474, lettering begins ~y=513 in the 1024×765 original.
  let minX = info.width, maxX = 0, minY = info.height, maxY = 0;
  for (let y = 0; y < 495; y++) for (let x = 0; x < info.width; x++) {
    if (ink(x, y)) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
  }
  const pad = 14;
  const box = { left: minX - pad, top: minY - pad, width: maxX - minX + pad * 2, height: maxY - minY + pad * 2 };
  await sharp(src).extract(box).png().toFile(p("public/brand/jay-ville-grove-mark.png"));
  console.log("brand mark box", box);
  // Responsive WebP versions of the mark and the full logo for on-page display.
  const markInfo = await variants(p("public/brand/jay-ville-grove-mark.png"), p("public/img/brand", "jay-ville-grove-mark"), null);
  const logoInfo = await variants(p("public/brand/jay-ville-grove-logo.jpg"), p("public/img/brand", "jay-ville-grove-logo"), null);
  await fs.writeFile(
    p("src/data/brand-meta.generated.json"),
    JSON.stringify({ mark: { width: markInfo.width, height: markInfo.height }, logo: { width: logoInfo.width, height: logoInfo.height } }, null, 2),
  );

  // Square icon: the mark centred on the logo's own ivory ground.
  const ivory = { r: 237, g: 234, b: 215 };
  const markBuf = await sharp(src).extract(box).toBuffer();
  const iconBase = async (size, scale) => {
    const inner = Math.round(size * scale);
    const mark = await sharp(markBuf).resize(inner, inner, { fit: "inside" }).toBuffer();
    return sharp({ create: { width: size, height: size, channels: 3, background: ivory } })
      .composite([{ input: mark, gravity: "center" }]).png();
  };
  await (await iconBase(192, 0.82)).png({ palette: true, quality: 90, compressionLevel: 9 }).toFile(p("src/app/icon.png"));
  await (await iconBase(180, 0.78)).png({ palette: true, quality: 90, compressionLevel: 9 }).toFile(p("src/app/apple-icon.png"));

  // Open Graph images: real photograph + official logo on its ivory ground.
  const logo = await sharp(p("public/brand/jay-ville-grove-logo.jpg")).resize({ width: 380, height: 470, fit: "inside" }).toBuffer();
  const logoMeta = await sharp(logo).metadata();
  const og = async (photo, out) => {
    const left = await sharp(photo).rotate().resize(720, 630, { fit: "cover", position: "attention" }).toBuffer();
    await sharp({ create: { width: 1200, height: 630, channels: 3, background: ivory } })
      .composite([{ input: left, left: 0, top: 0 }, { input: logo, left: 720 + Math.round((480 - logoMeta.width) / 2), top: Math.round((630 - logoMeta.height) / 2) }])
      .jpeg({ quality: 86, mozjpeg: true })
      .toFile(out);
  };
  await ensure(p("public/og"));
  // Home and Villa share images: see shareImage() below.
  try {
    await og(p("assets/experiences/paddy-dawn.png"), p("public/og/og-experiences.jpg"));
  } catch {
    /* experiences image not yet available */
  }
  console.log("brand + og done");
}

/**
 * Full-resolution hero stills cut from the original photographs, cropped to exclude the
 * corner watermarks (logo top-left, caption bottom-right).
 */
async function heroes(filter) {
  const list = [
    { file: "20261101_114643.jpg copy.jpg", out: "hero-pool-lawn", left: 0.14, bottom: 0.1, alt: "The private swimming pool set into a green lawn beneath tall coconut palms" },
    { file: "20261101_115058.jpg copy.jpg", out: "hero-veranda", left: 0.12, bottom: 0.13, alt: "View from the covered veranda across the lawn to the pool and coconut palms" },
  ];
  // Merge into the existing metadata so a filtered run (one crop) keeps the others.
  let meta = {};
  try {
    meta = JSON.parse(await fs.readFile(p("src/data/hero-meta.generated.json"), "utf8"));
  } catch {
    /* first run */
  }
  for (const h of list) {
    if (filter && filter !== h.out) continue;
    const src = p("Images", h.file);
    const m = await sharp(src).metadata();
    const box = { left: Math.round(m.width * h.left), top: 0, width: Math.round(m.width * (1 - h.left)), height: Math.round(m.height * (1 - h.bottom)) };
    const cropped = await sharp(src).rotate().extract(box).toBuffer();
    const out = await variants(cropped, p("public/img/hero", h.out), { description: `${h.alt}. Jay Ville Grove, Gampaha, Sri Lanka.`, ai: false });
    meta[h.out] = { ...out, alt: h.alt };
  }
  // Portrait crops for phones — art-directed so a tall screen downloads only the part of the photo
  // it actually shows, instead of a large landscape file that is mostly cropped away.
  const portraits = [
    { src: p("Images", "20261101_114643.jpg copy.jpg"), out: "hero-pool-lawn-portrait", centerX: 0.56, top: 0, bottom: 0.1, ai: false, ratio: 0.6, q: { avifQ: 40, webpQ: 58 },
      alt: "The private swimming pool set into a green lawn beneath tall coconut palms" },
    { src: p("assets/experiences/paddy-dawn.png"), out: "hero-paddy-portrait", centerX: 0.42, top: 0, bottom: 0, ai: true, ratio: 0.6, q: { avifQ: 40, webpQ: 58 },
      alt: "Illustrative image: mist rising over green Sri Lankan paddy fields at sunrise, framed by coconut palms" },
    // The Villa page hero on phones: the same centred 3:4 window the landscape photo shows there,
    // encoded with the villa photos' own quality settings (no `q` override), so it looks identical.
    { src: p("Images", "20261101_113534.jpg copy.jpg"), out: "hero-villa-terrace-portrait", centerX: 0.5, top: 0, bottom: 0, ai: false, ratio: 0.75, lossless: true,
      alt: "The villa beside its private swimming pool, with a wide paved terrace, lawn and coconut palms" },
  ];
  for (const h of portraits) {
    if (filter && filter !== h.out) continue;
    const m = await sharp(h.src).rotate().metadata();
    const upright = m.orientation && m.orientation >= 5 ? { width: m.height, height: m.width } : { width: m.width, height: m.height };
    const height = Math.round(upright.height * (1 - h.top - h.bottom));
    const width = Math.round(height * h.ratio);
    const left = Math.max(0, Math.min(upright.width - width, Math.round(upright.width * h.centerX - width / 2)));
    const crop = sharp(h.src).rotate().extract({ left, top: Math.round(upright.height * h.top), width, height });
    // `lossless`: hand the crop to the encoder without an intermediate JPEG, matching photos encoded straight from the original.
    const cropped = await (h.lossless ? crop.png({ compressionLevel: 1 }) : crop).toBuffer();
    const out = await variants(cropped, p("public/img/hero", h.out), { description: h.alt, ai: h.ai }, { maxWidth: 2400, ...h.q });
    meta[h.out] = { ...out, alt: h.alt };
  }
  await fs.writeFile(p("src/data/hero-meta.generated.json"), JSON.stringify(meta, null, 2));
  console.log("heroes:", Object.entries(meta).map(([k, v]) => `${k} ${v.width}×${v.height}`).join(", "));
}

/**
 * The link-preview ("share") image for WhatsApp, Facebook, LinkedIn, iMessage, X…: 1200×630.
 * Full-bleed photo of the villa and pool at an angle (owner's choice), framed to exclude both
 * watermarks (logo top-left, caption bottom-right), with a small official-logo plate in the corner.
 * The centre stays on the villa and pool, so square crops (WhatsApp) still show both.
 */
async function shareImage() {
  const src = p("Images", "20261101_113534.jpg copy.jpg");
  const m = await sharp(src).metadata();
  const left = Math.round(m.width * 0.13);
  const width = m.width - left;
  const height = Math.round(width / (1200 / 630));
  const top = Math.round(m.height * 0.12);
  const photo = await sharp(src).rotate().extract({ left, top, width, height }).resize(1200, 630).toBuffer();
  const logo = await sharp(p("public/brand/jay-ville-grove-logo.jpg")).resize({ width: 128 }).toBuffer();
  const lm = await sharp(logo).metadata();
  await ensure(p("public/og"));
  for (const out of ["og-home.jpg", "og-villa.jpg"]) {
    await sharp(photo).composite([{ input: logo, left: 32, top: 630 - 32 - lm.height }]).jpeg({ quality: 86, mozjpeg: true }).toFile(p("public/og", out));
  }
  console.log("share images: og-home.jpg, og-villa.jpg");
}

const only = process.argv[2];
if (!only || only === "villa") await villa();
if (!only || only === "experiences") await experiences();
if (!only || only === "brand") await brand();
if (!only || only === "heroes") await heroes(process.argv[3]);
if (!only || only === "share") await shareImage(); // e.g. `npm run images heroes hero-villa-terrace-portrait`
