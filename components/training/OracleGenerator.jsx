"use client";

import { useId, useMemo } from "react";
import { Icon } from "./ui";
import catalog from "../../shared/oracle-motifs.cjs";
import "./oracle-generator.css";

const motifs = catalog.oracleMotifs;
const motifIds = Object.keys(motifs);

const palettes = {
  atlantico: { label: "Atlántico", ink: "#092e40", metal: "#edd39d", swatch: "#164e66", turn: 0 },
  amatista: { label: "Amatista", ink: "#30233f", metal: "#f0d7b3", swatch: "#715587", turn: 66 },
  esmeralda: { label: "Esmeralda", ink: "#103a34", metal: "#eed8a8", swatch: "#317367", turn: -45 }
};

// Use a reproducible drawing for the editor, the reveal and later reviews.
function makeRandom(seed) {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function choose(items, random) {
  return items[Math.floor(random() * items.length)];
}

export function createOracleCard(motif, palette) {
  const seed = Math.floor(Math.random() * 2147483647) + 1;
  const random = makeRandom(seed);
  const symbol = motif || choose(motifIds, random);
  const colour = palette || choose(Object.keys(palettes), random);
  const [title, message] = choose(motifs[symbol].verses, random);
  return { seed, motif: symbol, palette: colour, title, message };
}

export const firstLight = {
  seed: 1, motif: "gema", palette: "atlantico", title: "La primera luz", message: "Hoy empieza tu historia en Te Quiero."
};

function point(x, y) { return x.toFixed(2) + "," + y.toFixed(2); }

function makeDesign(seed) {
  const random = makeRandom(seed);
  const position = `${48 + random() * 4}% ${47 + random() * 5}%`;
  const zoom = 1.014 + random() * .047;
  const bend = 9 + random() * 19;
  const spacing = 2.4 + random() * 2;
  const strands = 4 + Math.floor(random() * 5);
  const waves = Array.from({ length: strands }, (_, i) => {
    const y = 379 - spacing * i;
    return `M7,${y}Q69,${y - bend} 125,${y + 3}T293,${y - bend / 2}`;
  }).join(" ");
  const constellations = [0, 1, 2].map((side) => {
    // Keep the central subject clear, even when a new sky chart is generated.
    const startX = side === 0 ? 15 : side === 1 ? 214 : 142;
    const count = 4 + Math.floor(random() * 5);
    return Array.from({ length: count }, (_, i) => ({
      x: startX + i * (65 / count) + random() * 6,
      y: 9 + random() * (side === 2 ? 17 : 67),
      radius: .55 + random() * 1.2
    }));
  });
  const pivot = choose([34, 266], random);
  const radius = 8 + random() * 9;
  const teeth = 12 + Math.floor(random() * 9);
  const rays = Array.from({ length: teeth }, (_, i) => {
    const a = i * Math.PI * 2 / teeth;
    const cx = Math.cos(a), sy = Math.sin(a);
    const length = i % 2 ? 1.22 : 1.45;
    return "M" + point(pivot + cx * radius, 331 + sy * radius) + "L" + point(pivot + length * cx * radius, 331 + length * sy * radius);
  }).join("");
  return { position, zoom, waves, constellations, pivot, radius, rays };
}

function Engraving({ design }) {
  return <svg className="oracle-generated-engraving" viewBox="0 0 300 400" preserveAspectRatio="none" aria-hidden="true" focusable="false">
    {design.constellations.map((stars, i) => <g key={i}>
      <polyline points={stars.map(star => point(star.x, star.y)).join(" ")} fill="none" stroke="currentColor" strokeWidth=".55" opacity=".69"/>
      {stars.map((star, j) => <circle key={j} cx={star.x} cy={star.y} r={star.radius} fill="currentColor"/>)}
    </g>)}
    <path d={design.waves} fill="none" stroke="currentColor" strokeWidth=".7" opacity=".8"/>
    <g fill="none" stroke="currentColor" strokeWidth=".75">
      <circle cx={design.pivot} cy="331" r={design.radius}/>
      <circle cx={design.pivot} cy="331" r={design.radius * .77}/>
      <path d={design.rays}/>
      <path d={`M${design.pivot},${331 - design.radius * .56}l${design.radius * .32},${design.radius * .56}l-${design.radius * .32},${design.radius * .56}l-${design.radius * .32},-${design.radius * .56}Z`}/>
    </g>
  </svg>;
}

export function OracleCardArt({ card = firstLight, onLoad, onError, original = false }) {
  const design = useMemo(() => makeDesign(card.seed), [card.seed]);
  const tintId = useId();
  const motif = motifs[card.motif];
  const palette = palettes[card.palette];
  const style = {
    "--card-ink": palette.ink, "--card-metal": palette.metal,
    "--card-position": original ? "center" : design.position, "--card-zoom": original ? 1 : design.zoom
  };
  return <span className="oracle-generated-face" style={style}>
    {palette.turn !== 0 && <svg className="oracle-ink-filter" width="0" height="0" aria-hidden="true" focusable="false">
      <defs><filter id={tintId} colorInterpolationFilters="sRGB">
        <feColorMatrix type="hueRotate" values={palette.turn} result="tinted"/>
        {/* Select the blue engraving ink so skin, paper and gold keep their warm tones. */}
        <feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -5 0 5 0 0" result="blueInk"/>
        <feComposite in="tinted" in2="blueInk" operator="in" result="colouredInk"/>
        <feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="colouredInk"/></feMerge>
      </filter></defs>
    </svg>}
    <span className="oracle-generated-plate">
      <img src={motif.image} width="640" height="853" style={palette.turn ? { filter: `url(#${tintId})` } : undefined}
        alt={motif.description} onLoad={onLoad} onError={onError}/>
      {!original && <Engraving design={design}/>}
    </span>
    <span className="oracle-generated-title" data-length={card.title.length > 32 ? "long" : card.title.length > 20 ? "medium" : "short"}>{card.title}</span>
  </span>;
}

export function OracleGenerator({ card, onChange }) {
  const symbolField = useId();
  const motifIndex = motifIds.indexOf(card.motif);
  function generate(motif) {
    const next = createOracleCard(motif, card.palette);
    // Keep a dedication written by Personas when trying a different illustration.
    const currentVerses = motifs[card.motif].verses;
    if (card.title.trim() && !currentVerses.some(([title]) => title === card.title)) next.title = card.title;
    if (card.message.trim() && !currentVerses.some(([, message]) => message === card.message)) next.message = card.message;
    onChange(next);
  }
  function browse(offset) {
    generate(motifIds[(motifIndex + offset + motifIds.length) % motifIds.length]);
  }
  return <section className="oracle-studio" aria-label="Generador de cartas de oráculo">
    <h2>Generador de cartas de oráculo</h2>
    <div className="oracle-studio-layout">
      <figure className="oracle-studio-preview">
        <OracleCardArt card={card}/>
        <figcaption>{card.message}</figcaption>
      </figure>
      <div className="oracle-studio-fields">
        <div className="tx-field">
          <label htmlFor={symbolField}>Símbolo</label>
          <div className="oracle-studio-symbol">
            <button type="button" aria-label="Figura anterior" onClick={() => browse(-1)}><Icon name="chevron" size={16}/></button>
            <select id={symbolField} value={card.motif} onChange={event => generate(event.target.value)}>{motifIds.map(id =>
              <option key={id} value={id}>{motifs[id].label}</option>)}</select>
            <button type="button" aria-label="Figura siguiente" onClick={() => browse(1)}><Icon name="chevron" size={16}/></button>
          </div>
        </div>
        <fieldset className="oracle-studio-colours">
          <legend>Paleta</legend>
          <div>{Object.entries(palettes).map(([id, palette]) => <label key={id}>
            <input type="radio" name="oracle-palette" value={id} checked={card.palette === id} onChange={() => onChange({ ...card, palette: id })}/>
            <span style={{ "--oracle-swatch": palette.swatch }}><i aria-hidden="true"/>{palette.label}</span>
          </label>)}</div>
        </fieldset>
        <button type="button" className="tx-link oracle-studio-generate" onClick={() => generate(card.motif)}>
          <Icon name="gem" size={16}/> Generar variación
        </button>
        <label className="tx-field"><span>Título de la carta</span>
          <input required pattern=".*\S.*" maxLength={60} value={card.title} onChange={event => onChange({ ...card, title: event.target.value })}/>
        </label>
        <label className="tx-field"><span>Dedicatoria</span>
          <textarea required rows={3} maxLength={240} value={card.message} onChange={event => onChange({ ...card, message: event.target.value })}/>
        </label>
      </div>
    </div>
  </section>;
}
