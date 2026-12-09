import {preload} from "react-dom";

const workshop = "/fotos/taller-joyero.webp";
const mobileSize = "(max-width: 680px) calc(100vw - clamp(32px, 8vw, 56px))";
// On desktop the original photo fills the panel by height, especially the panoramic workshop.
const standardSizes = `${mobileSize}, clamp(400px, 37vw, 570px)`;
const workshopSizes = `${mobileSize}, clamp(600px, 58vw, 900px)`;

const sources = {
  [workshop]: [
    "/fotos/inicio/taller-joyero-480-4c148c0ccd41.webp 480w",
    "/fotos/inicio/taller-joyero-768-9d806447f3df.webp 768w",
    "/fotos/inicio/taller-joyero-960-08ea55037a39.webp 960w",
    `${workshop} 1450w`,
  ].join(", "),
  "/fotos/mesa-taller.webp": [
    "/fotos/inicio/mesa-taller-480-5204fec44301.webp 480w",
    "/fotos/inicio/mesa-taller-768-b06f3c0cbee6.webp 768w",
    "/fotos/mesa-taller.webp 850w",
  ].join(", "),
  "/fotos/joya-oro.webp": [
    "/fotos/inicio/joya-oro-480-f64e3c9b8a39.webp 480w",
    "/fotos/inicio/joya-oro-768-ae47d6b2d115.webp 768w",
    "/fotos/joya-oro.webp 850w",
  ].join(", "),
  "/fotos/vitrina.webp": [
    "/fotos/inicio/vitrina-480-ae7f7c4277f0.webp 480w",
    "/fotos/inicio/vitrina-768-3afd76fe2f7c.webp 768w",
    "/fotos/vitrina.webp 850w",
  ].join(", "),
};

export function actionPhoto(action) {
  return action?.photo || (action?.kind === "ensayo" ? "/fotos/mesa-taller.webp" : workshop);
}

export function heroImageProps(src) {
  if (!src?.startsWith("/fotos/") || !Object.hasOwn(sources, src)) return {src};
  return {src, srcSet: sources[src], sizes: src === workshop ? workshopSizes : standardSizes};
}

export function preloadHeroPhoto(src) {
  const {srcSet, sizes} = heroImageProps(src);
  if (srcSet) preload(src, {as: "image", fetchPriority: "high", imageSrcSet: srcSet, imageSizes: sizes});
}
