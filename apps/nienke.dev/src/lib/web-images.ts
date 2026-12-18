// Where scripts/web-images.mjs writes the web versions of the archive images. The data
// files (generated, or long) keep naming the originals; pages map them here.
const stem = (src: string) => src.slice(src.lastIndexOf("/") + 1).replace(/\.\w+$/, "");

export const tumblrStill = (src: string) => `/tumblr/web/${stem(src)}.webp`;

export const tumblrMotion = (src: string) => `/tumblr/web/${stem(src)}-anim.webp`;

export const oldSiteWeb = (src: string) => `/old-sites/web/${stem(src)}.avif`;
