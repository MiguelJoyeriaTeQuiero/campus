import { useId } from "react";

// The prototype stores each earned award as a title and its citation.
const designs = new Map([
  ["Embajadora", ["cup", "gold"]],
  ["Ojo de joyera", ["gem", "ice"]],
  ["Cliente feliz", ["heart", "pearl"]],
  ["Racha de 5", ["flame", "ocean"]],
  ["Cuentas claras", ["scales", "ice"]],
  ["DPO 2026", ["target", "gold"]],
  ["SAGE 200", ["book", "ocean"]],
]);

const emblems = {
  cup: <>
    <path d="M-12-10h-7v4q0 8 10 9m21-13h7v4q0 8-10 9" fill="none" strokeWidth="2.8"/>
    <path d="M-12-13h24l-2 13q-1 7-8 9v4l6 2v2H-8v-2l6-2V9q-7-2-8-9z"/>
    <path d="M-7-8l1 7" fill="none" stroke="var(--enamel-dark)" strokeWidth="1.6"/>
  </>,
  gem: <>
    <path d="m-18-4 8-9h20l8 9L0 16z"/>
    <path d="M-17-4h34M-9-12l3 8 6 18L6-4l4-8M-6-4l6-8 6 8" fill="none" stroke="var(--enamel-dark)" strokeWidth="1.5"/>
  </>,
  heart: <>
    <path d="M1 6C-5 1-11-3-11-9c0-7 8-10 12-3 5-7 13-4 13 2C14-4 9 0 1 6Z"/>
    <path d="m-17 9 6-4q3-2 7 0l5 2q3 2 0 4h-6m-11 1 8 4q4 2 8 0l14-8q3-3 0-4l-9 4" fill="none" strokeWidth="2.5"/>
  </>,
  flame: <>
    <path d="M1-18c1 9 12 12 13 22 0 9-6 14-14 14S-14 12-14 5c0-5 3-9 6-13-1 5 0 7 2 8 1-6 8-9 7-18Z"/>
    <path d="M2 0c1 5 6 6 6 11a7 7 0 0 1-14 0c0-4 4-6 5-9 0 4 1 5 2 5z" fill="var(--enamel-dark)" stroke="none"/>
  </>,
  scales: <g fill="none" strokeWidth="2.5"><path d="M0-14v28m-8 1H8m-22-24h28M-13-8l-6 13h12Zm26 0L7 5h12Z"/><path d="M-19 5q6 8 12 0m14 0q6 8 12 0" fill="currentColor"/></g>,
  target: <g fill="none" strokeWidth="2.8"><circle r="15"/><circle r="8"/><path d="m0 0 14-14m-1-4v6h6"/></g>,
  book: <><path d="M-16-12q9-3 16 2 7-5 16-2v24q-9-3-16 2-8-5-16-2z"/><path d="M0-9v20m-12-17 7 1m-7 5 7 1m10-6 7-1M5 1l7-1" fill="none" stroke="var(--enamel-dark)" strokeWidth="1.6"/></>,
  star: <path d="m0-17 5 11 12 2-9 8 2 12L0 10l-10 6 2-12-9-8 12-2z"/>,
};

export function AwardMedal({ title }) {
  const id = useId();
  const [emblem, finish] = designs.get(title) || ["star", "gold"];
  return <svg className={"career-medal medal-" + finish} viewBox="0 0 112 116" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id={id + "-rim"} x2=".85" y2="1">
        <stop stopColor="var(--metal-light)"/><stop offset=".28" stopColor="var(--metal-mid)"/>
        <stop offset=".49" stopColor="var(--metal-light)"/><stop offset=".76" stopColor="var(--metal-mid)"/>
        <stop offset="1" stopColor="var(--metal-shadow)"/>
      </linearGradient>
      <linearGradient id={id + "-face"} x2=".85" y2="1">
        <stop stopColor="var(--enamel-light)"/><stop offset=".52" stopColor="var(--enamel)"/><stop offset="1" stopColor="var(--enamel-dark)"/>
      </linearGradient>
    </defs>
    <g strokeLinejoin="round">
      <path d="m37 61 21 9-16 37-7-12-13 3z" fill="var(--enamel)"/>
      <path d="m75 61-21 9 16 37 7-12 13 3z" fill="var(--enamel-dark)"/>
      <path d="m40 71-9 22m41-22 10 22" fill="none" stroke="var(--metal-mid)" strokeWidth="1.6"/>
    </g>
    <circle cx="56" cy="48" r="39" fill={`url(#${id}-rim)`} stroke="var(--metal-shadow)" strokeWidth="1.1"/>
    <circle cx="56" cy="48" r="36.7" fill="none" stroke="var(--metal-shadow)" strokeWidth="1.8" strokeDasharray=".85 3.05"/>
    <circle cx="56" cy="48" r="33.5" fill={`url(#${id}-face)`} stroke="var(--metal-light)" strokeWidth="1.4"/>
    <circle cx="56" cy="48" r="29" fill="none" stroke="var(--metal-light)" strokeOpacity=".63" strokeWidth=".7"/>
    <g transform="translate(56 48)" color="var(--metal-light)" fill={`url(#${id}-rim)`} stroke="currentColor" strokeWidth="1" strokeLinejoin="round" strokeLinecap="round">
      {emblems[emblem]}
    </g>
  </svg>;
}
