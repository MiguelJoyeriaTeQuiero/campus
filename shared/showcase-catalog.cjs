'use strict';

const directory = '/materiales/escaparate/';
const pieces = [
  {id:'colgante', label:'Colgante Esmeralda', standLabel:'Busto de collar', width:.31, height:.72},
  {id:'aros', label:'Aros de oro', standLabel:'Soporte de pendientes', width:.17, height:.38},
  {id:'alianza', label:'Alianza clásica', standLabel:'Expositor de anillo', width:.195, height:.215},
  {id:'pulsera', label:'Pulsera fina', standLabel:'Soporte de pulsera', width:.17, height:.45},
].map(piece=>({...piece, src:directory+piece.id+'.webp', emptySrc:directory+piece.id+'-vacio.webp', thumb:directory+piece.id+'-mini.webp'}));
const pieceIds = pieces.map(piece=>piece.id);
const byId = Object.fromEntries(pieces.map(piece=>[piece.id,piece]));
const jewelIdPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const shelf = {back:.655, front:.94, side:.035};
const defaultComposition = {
  leadId:'colgante',
  pieces:[
    {id:'colgante', x:.40, y:.86},
    {id:'aros', x:.15, y:.91},
    {id:'alianza', x:.64, y:.91},
    {id:'pulsera', x:.84, y:.85},
  ],
};
const emptyComposition = {
  leadId:null,
  pieces:defaultComposition.pieces.map(point=>({...point,mounted:false})),
};

function isMounted(point) {
  // Saved showcases from the original editor always displayed every jewel.
  return Boolean(point && (!Object.hasOwn(point,'mounted') || point.mounted===true));
}

function jewelForPoint(point,jewels=[]) {
  if (!isMounted(point)) return null;
  if (!point.jewelId) return byId[point.id] ?? null;
  return jewels.find(jewel=>jewel.id===point.jewelId && jewel.standId===point.id) ?? null;
}

const clamp = (value,min,max)=>Math.min(max,Math.max(min,value));
function sizeOnShelf(id,y) {
  // Keep the original photographic scale at the two calibration marks.
  // The new editor can use more of the tabletop behind and in front of them.
  const depth = clamp(y,shelf.back,shelf.front);
  const scale = .84+.19*(depth-.72)/(.925-.72);
  return {width:byId[id].width*scale, height:byId[id].height*scale};
}
function boundToShelf(id,point) {
  const y = clamp(point.y,shelf.back,shelf.front);
  const margin = shelf.side+sizeOnShelf(id,y).width/2;
  return {x:clamp(point.x,margin,1-margin),y};
}
function collide(a,b) {
  const sa=sizeOnShelf(a.id,a.y), sb=sizeOnShelf(b.id,b.y);
  // Each support occupies an oval patch of the stone table.
  const dx=(a.x-b.x)/((sa.width+sb.width)*.38);
  const dy=(a.y-b.y)/.075;
  if (dx*dx+dy*dy<1) return true;
  // At different depths the front display can overlap, but must leave
  // the rear piece visible to the person taking the five-second test.
  const rear=a.y<=b.y?sa:sb;
  const overX=Math.min(a.x+sa.width/2,b.x+sb.width/2)-Math.max(a.x-sa.width/2,b.x-sb.width/2);
  const overY=Math.min(a.y,b.y)-Math.max(a.y-sa.height,b.y-sb.height);
  return overX>0 && overY>0 && overX*overY>rear.width*rear.height*.55;
}
function canPlace(point,layout) {
  if (!byId[point.id] || !Number.isFinite(point.x) || !Number.isFinite(point.y)) return false;
  const bounded=boundToShelf(point.id,point);
  if (Math.abs(bounded.x-point.x)>1e-8 || Math.abs(bounded.y-point.y)>1e-8) return false;
  return !layout.some(other=>other.id!==point.id && collide(point,other));
}
function validPlacement(layout) {
  return Array.isArray(layout) && layout.length===pieceIds.length
    && pieceIds.every(id=>layout.some(piece=>piece?.id===id))
    && layout.every(piece=>Number.isFinite(piece.x) && Number.isFinite(piece.y) &&
      (!Object.hasOwn(piece,'mounted') || typeof piece.mounted==='boolean') &&
      (!Object.hasOwn(piece,'jewelId') || (isMounted(piece) && typeof piece.jewelId==='string' && jewelIdPattern.test(piece.jewelId))))
    && layout.every(piece=>canPlace(piece,layout));
}

function canPublish(composition) {
  return validPlacement(composition?.pieces) &&
    composition.pieces.some(point=>point.id===composition.leadId && isMounted(point));
}

function sameComposition(a,b) {
  return Boolean(a && b && a.leadId===b.leadId && a.pieces.length===b.pieces.length &&
    a.pieces.every(p=>b.pieces.some(q=>p.id===q.id && p.x===q.x && p.y===q.y &&
      isMounted(p)===isMounted(q) && p.jewelId===q.jewelId)));
}

module.exports={pieces,pieceIds,defaultComposition,emptyComposition,isMounted,jewelForPoint,canPublish,sameComposition,shelf,sizeOnShelf,boundToShelf,canPlace,validPlacement};
