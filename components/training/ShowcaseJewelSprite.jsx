import "./showcase-jewel-sprite.css";

export function ShowcaseJewelSprite({stand,jewel}) {
  const builtIn=jewel?.id===stand.id;
  return <span className="sc-jewel-sprite" data-stand={stand.id} aria-hidden="true">
    <img className="sc-jewel-support" src={builtIn?stand.src:stand.emptySrc} alt="" draggable="false"/>
    {jewel && !builtIn && <img className="sc-jewel-photo" src={jewel.src} alt="" draggable="false"/>}
  </span>;
}
