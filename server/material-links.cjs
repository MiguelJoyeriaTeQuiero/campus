'use strict';

// Shared by the course editor and the API so bundled materials survive edits.
const bundledMaterials = new Set(['/materiales/demo/guia-relevo.html', '/materiales/demo/conciliacion.html']);
function materialHref(value) {
  if (!value) return null;
  if (bundledMaterials.has(value)) return value;
  try {
    const parsed=new URL(value);
    return ['http:', 'https:'].includes(parsed.protocol) && !parsed.username && !parsed.password ? parsed.href : null;
  } catch { return null; }
}
function materialVideo(href,filename) {
  if (!href) return null;
  if (filename) return /\.(mp4|webm)$/i.test(filename) ? {provider:'file'} : null;
  const safe=materialHref(href);
  if (!safe || safe.startsWith('/')) return null;
  const url=new URL(safe);
  let id;
  if (url.hostname==='youtu.be') id=url.pathname.slice(1);
  if (['www.youtube.com','youtube.com','m.youtube.com','www.youtube-nocookie.com'].includes(url.hostname)) {
    id=url.pathname==='/watch' ? url.searchParams.get('v') : /^\/(?:shorts|embed|live)\/([^/]+)\/?$/.exec(url.pathname)?.[1];
  }
  if (/^[A-Za-z0-9_-]{11}$/.test(id || '')) return {provider:'youtube',poster:'https://i.ytimg.com/vi/'+id+'/hqdefault.jpg'};
  return /\.(mp4|webm)$/i.test(url.pathname) ? {provider:'file'} : null;
}
module.exports={materialHref,materialVideo};
