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
module.exports={materialHref};
