// Writes the web versions of the archive images next to the originals, which stay
// where they are: public/tumblr/web and public/old-sites/web. Run it after
// scripts/tumblr-page.py or when a screenshot is added: pnpm exec node scripts/web-images.mjs
//
//  tumblr jpg    -> web/<id>.webp         (already 800px wide, the grid shows them at 360-480)
//  tumblr gif    -> web/<id>-anim.webp    (animated, plays when clicked)
//  old-sites     -> web/<name>.avif       (at most 1280px wide: the column is ~650px, so that's
//                                          sharp on 2x screens. The page links the original.)
//
// The paths are mapped in src/lib/web-images.ts. Files that are already up to date are skipped.
import { mkdir, readdir, stat } from "node:fs/promises";
import { basename, extname } from "node:path";
import process from "node:process";
import sharp from "sharp";

const OLD_SITES_WIDTH = 1280;

const upToDate = async (source, output) => {
  try {
    return (await stat(output)).mtimeMs >= (await stat(source)).mtimeMs;
  } catch {
    return false;
  }
};

async function convert(dir, pick) {
  await mkdir(`${dir}/web`, { recursive: true });
  let before = 0;
  let after = 0;
  let skipped = 0;
  for (const file of await readdir(dir)) {
    const job = pick(file, basename(file, extname(file)));
    if (!job) continue;
    const source = `${dir}/${file}`;
    const output = `${dir}/web/${job.name}`;
    if (await upToDate(source, output)) {
      skipped++;
      continue;
    }
    const info = await job.encode(sharp(source, job.input)).toFile(output);
    before += (await stat(source)).size;
    after += info.size;
  }
  const mb = (bytes) => (bytes / 1048576).toFixed(1);
  process.stdout.write(
    `${dir}: ${mb(before)} MB -> ${mb(after)} MB${skipped ? `, ${skipped} already up to date` : ""}\n`
  );
}

await convert("public/tumblr", (file, id) => {
  if (file.endsWith(".jpg"))
    return {
      name: `${id}.webp`,
      encode: (image) => image.webp({ quality: 78 }),
    };
  if (file.endsWith(".gif"))
    return {
      name: `${id}-anim.webp`,
      input: { animated: true },
      encode: (image) => image.webp({ quality: 75, effort: 4 }),
    };
});

await convert("public/old-sites", (file, name) => {
  if (!/\.(png|jpg)$/.test(file)) return;
  return {
    name: `${name}.avif`,
    encode: (image) =>
      image
        .resize({ width: OLD_SITES_WIDTH, withoutEnlargement: true })
        .avif({ quality: 62, effort: 4 }),
  };
});
