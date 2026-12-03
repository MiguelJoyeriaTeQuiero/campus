import {dateLabel} from "./ui";

const calendarMonth = new Intl.DateTimeFormat("es-ES", {month:"long", timeZone:"UTC"});

export function DateTile({date,precision=10}) {
 const stamp = typeof date === "string" ? date.slice(0,precision === 4 || precision === 7 ? precision : 10) : "";
 const iso = stamp.length === 4 ? stamp+"-01-01" : stamp.length === 7 ? stamp+"-01" : stamp;
 const day = new Date(iso+"T12:00:00Z");
 if (Number.isNaN(day.getTime()) || day.toISOString().slice(0,10) !== iso) {
   return <span className="tx-date tx-date-pending">
     <span className="tx-date-heading">Fecha</span><span className="tx-date-value">Sin fijar</span>
   </span>;
 }
 const exact = stamp.length === 10;
 const heading = stamp.length === 4 ? "Año" : calendarMonth.format(day).slice(0,3);
 const fullLabel = dateLabel(iso,false,stamp.length);
 return <time dateTime={stamp} className={"tx-date"+(exact?"":" tx-date-period")} aria-label={fullLabel} title={fullLabel}>
   <span className="tx-date-heading">{heading}</span>
   <span className="tx-date-value">{exact ? day.getUTCDate() : stamp.slice(0,4)}</span>
 </time>;
}
