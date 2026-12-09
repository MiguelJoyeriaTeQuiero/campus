export {defaultPreferences} from "../../server/appearance-options.cjs";

export const homeChoices = [
  {id:"continue", label:"Continuar donde lo dejé", icon:"play"},
  {id:"counter", label:"Modo mostrador", icon:"store"},
  {id:"sessions", label:"Mis próximas sesiones", icon:"convocatorias"},
  {id:"path", label:"Mi camino", icon:"camino"},
  {id:"challenges", label:"Retos por turnos", icon:"directo"},
  {id:"practice", label:"Validación en tienda", icon:"checklist"},
];

export const sectionChoices = [
  {id:"guia", label:"Guía Te Quiero", icon:"catalogo"},
  {id:"catalogo", label:"Catálogo", icon:"catalogo"},
  {id:"mostrador", label:"Modo mostrador", icon:"store"},
  {id:"convocatorias", label:"Mi calendario", icon:"convocatorias"},
  {id:"camino", label:"Mi camino", icon:"camino"},
  {id:"expediente", label:"Mi expediente", icon:"award"},
  {id:"retos", label:"Retos por turnos", icon:"directo"},
  {id:"validaciones", label:"Validación en tienda", icon:"checklist"},
  {id:"directo", label:"TQ en directo", icon:"broadcast"},
  {id:"ojo-de-joyera", label:"Ojo de joyera", icon:"gem"},
  {id:"escaparate", label:"El escaparate de cinco segundos", icon:"store"},
  {id:"ensayo", label:"Ensayo general", icon:"personas"},
  {id:"turno", label:"Prueba tu próximo puesto", icon:"camino"},
  {id:"apoyo", label:"Mis refuerzos", icon:"checklist"},
  {id:"novedades", label:"Cambios en mis cursos", icon:"catalogo"},
];

export const coverChoices = [
  {id:"wave", label:"Onda TQ", src:null},
  {id:"workshop", label:"Taller", src:"/fotos/taller-joyero.webp"},
  {id:"showcase", label:"Vitrina", src:"/fotos/vitrina.webp"},
  {id:"gems", label:"Gemas", src:"/fotos/mesa-taller.webp"},
];

export function coverSource(cover, customCover) {
  return cover === "custom" ? customCover : coverChoices.find(item=>item.id===cover)?.src;
}

export function coverStyle(preferences, customCover) {
  const src = coverSource(preferences.cover,customCover);
  return src ? {backgroundImage:'url("'+src+'")', backgroundPosition:"center "+preferences.coverPosition+"%", backgroundSize:"cover"} : {};
}

export function getEarnedBadges(person) {
  return (person?.career?.awards || []).map(([title,description])=>({id:title,title,description}));
}

export function shortcutLink(shortcut) {
  if (shortcut.type==="procedure") return "/campus/mostrador/"+encodeURIComponent(shortcut.id);
  return shortcut.id==="directo" ? "/directo" : "/campus/"+encodeURIComponent(shortcut.id);
}

export function appearanceAttributes(preferences, systemDark=false) {
  const {theme, accent, textSize, spacing, reduceMotion} = preferences;
  return {
    "data-tq-theme":theme,
    "data-tq-mode":theme==="system" ? (systemDark ? "dark" : "light") : theme,
    "data-tq-accent":accent,
    "data-tq-text":textSize,
    "data-tq-spacing":spacing,
    "data-tq-motion":reduceMotion ? "reduced" : "full",
  };
}
