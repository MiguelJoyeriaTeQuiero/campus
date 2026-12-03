'use strict';

const themes = ['light', 'dark', 'system'];
const accents = ['tq', 'sapphire', 'emerald', 'amethyst', 'gold'];
const covers = ['wave', 'workshop', 'showcase', 'gems', 'custom'];
const homeBlocks = ['continue', 'counter', 'sessions', 'path', 'challenges', 'practice'];
const shortcutSections = ['guia', 'catalogo', 'mostrador', 'convocatorias', 'camino', 'expediente', 'retos', 'validaciones', 'directo', 'ojo-de-joyera', 'escaparate', 'ensayo', 'turno', 'apoyo', 'novedades'];
const textSizes = ['normal', 'large', 'larger'];
const spacings = ['comfortable', 'compact', 'spacious'];

function defaultPreferences() {
  return {
    theme:'light', accent:'tq', cover:'wave', coverPosition:50,
    homeOrder:[...homeBlocks], shortcuts:[], featuredBadges:[], favoriteBadge:null,
    textSize:'normal', spacing:'comfortable', reduceMotion:false
  };
}

module.exports = {defaultPreferences, themes, accents, covers, homeBlocks, shortcutSections, textSizes, spacings};
