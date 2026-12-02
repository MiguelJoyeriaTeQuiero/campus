"use client";

import {AwardMedal} from "./AwardMedal";
import {Picture} from "./ProfilePicture";
import {Icon} from "./ui";
import {appearanceAttributes,coverStyle,homeChoices,sectionChoices} from "./appearance-options";
import {useSystemDark} from "./appearance-context";
import "./personal-home.css";

export function AppearancePreview({preferences,customCover,profileImage,person,procedures,showAwards}) {
  const dark=useSystemDark();
  const name=person.name || person.email || "Alumno";
  const initials=name.trim().split(/\s+/).slice(0,2).map(part=>part.charAt(0)).join("").toUpperCase();
  const blocks=preferences.homeOrder.map(id=>homeChoices.find(block=>block.id===id)).filter(Boolean);
  const shortcuts=preferences.shortcuts.map(item=>item.type==="section" ? sectionChoices.find(s=>s.id===item.id)?.label : procedures.find(p=>p.id===item.id)?.title).filter(Boolean);
  return <aside className="look-preview" aria-label="Vista previa de mi aspecto" id="appearance-preview" tabIndex={-1}>
    <h2>Vista previa</h2>
    <div className="look-sample" {...appearanceAttributes(preferences,dark)}>
      <div className={"look-sample-hero"+(preferences.cover!=="wave"?" has-picture":"")}>
        <div className={"look-sample-photo"+(preferences.cover!=="wave"?" personal-cover-art":"")} style={coverStyle(preferences,customCover)} aria-hidden="true"/>
        <div className="look-sample-identity">
          <div className="look-sample-avatar"><Picture image={profileImage} initials={initials}/>
            {preferences.favoriteBadge && <span className="look-mini-medal" title={preferences.favoriteBadge}><AwardMedal title={preferences.favoriteBadge}/></span>}
          </div>
          <div><small>{showAwards?"Mi expediente":"Mi aprendizaje"}</small><strong>{showAwards?name:"Hola, "+name.split(/[ @]/)[0]+"."}</strong></div>
        </div>
      </div>
      {showAwards ? <section className="look-sample-content">
        <h3>Mi vitrina</h3>
        {preferences.featuredBadges.length ? <ul className="look-sample-awards">{preferences.featuredBadges.map(title=><li key={title}><AwardMedal title={title}/><span>{title}</span></li>)}</ul> : <p>Aquí verás las insignias que elijas.</p>}
      </section> : <section className="look-sample-content">
        {shortcuts.length>0 && <div className="look-sample-shortcuts">{shortcuts.map((label,i)=><span key={i}>{label}</span>)}</div>}
        <ul className="look-sample-blocks">{blocks.map(block=><li key={block.id}>
          <span className="look-mini-icon"><Icon name={block.icon} size={16}/></span><b>{block.label}</b><Icon name="chevron" size={13}/>
        </li>)}</ul>
      </section>}
    </div>
    <a className="tx-link look-preview-link" href="#appearance-controls"><Icon name="back" size={15}/>Volver a los ajustes</a>
  </aside>;
}
