import { Mesh, MeshBasicMaterial, Plane, RingGeometry, Vector3 } from "three";

function insideOutline(x,z,points) {
  let inside=false;
  for (let i=0,j=points.length-1;i<points.length;j=i++) {
    const [ax,az]=points[i], [bx,bz]=points[j];
    if ((az>z)!==(bz>z) && x<(bx-ax)*(z-az)/(bz-az)+ax) inside=!inside;
  }
  return inside;
}

export function createVenueTour(view, { scene, camera, centers, landmarks, landingSurfaces, campusSize, characters, redraw, signal }) {
  const {cast,venues,words,portraitSrc}=window.FamilyDayGuides, {t}=window.FamilyDayI18n;
  const models=[...landmarks.values()].map(item=>item.model);
  const outside=new Plane(new Vector3(0,1,0),3.15), normal=new Vector3(), screen=new Vector3();
  const ring=new Mesh(new RingGeometry(1.55,1.78,36),new MeshBasicMaterial({color:0x147773,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));
  ring.rotation.x=-Math.PI/2;
  ring.visible=false;
  scene.add(ring);
  const card=document.createElement("section");
  card.className="guide-tour-card";
  card.hidden=true;
  card.tabIndex=-1;
  card.setAttribute("aria-labelledby","guide-tour-title");
  card.innerHTML=`<img alt=""><div class="guide-tour-copy" aria-live="polite"><small data-speaker></small><h2 id="guide-tour-title"></h2>
    <p data-tour-intro></p><small data-tour-location></small></div>
    <button type="button" class="guide-tour-close" aria-label="${words("關閉介紹","Close introduction")}">×</button>
    <a class="text-link" data-action="directory-zone" data-tour-details>${words("看攤位與活動","See stalls and activities")} ›</a>`;
  view.append(card);
  let speaker=null;
  const title=card.querySelector("h2"), intro=card.querySelector("[data-tour-intro]"), where=card.querySelector("[data-tour-location]");
  function dismiss() {
    speaker=null;
    card.hidden=true;
    characters.endIntro();
    redraw();
  }
  const closeToMap=()=>{dismiss();view.querySelector("canvas").focus({preventScroll:true});};
  card.querySelector("button").addEventListener("click",closeToMap,{signal});
  view.addEventListener("keydown",event=>{
    if(event.key==="Escape" && !card.hidden && !view.dataset.carrying) {
      event.preventDefault();event.stopPropagation();closeToMap();
    }
  },{signal});
  signal.addEventListener("abort",()=>card.remove(),{once:true});

  // 直接取可站立表面的射線交點；屋頂、球場和道路各有高度，斜視時腳底仍對準放手的位置。
  function groundAt(ray) {
    const hit=ray.intersectObjects(landingSurfaces,false).find(hit=>normal.copy(hit.face.normal).transformDirection(hit.object.matrixWorld).y>.65);
    return hit?.point || ray.ray.intersectPlane(outside,new Vector3());
  }
  function targetAt(ray,label="") {
    const point=groundAt(ray);
    if (!point) return null;
    if (label) return {area:label,point};
    let part=ray.intersectObjects(models,true)[0]?.object;
    while (part && !part.userData.areaId) part=part.parent;
    if (part) return {area:part.userData.areaId,point};
    const stage=landmarks.get("stage").model.position;
    if (Math.hypot(point.x-stage.x,point.z-stage.z)<8) return {area:"stage",point};
    const x=point.x/campusSize.width+.5,z=point.z/campusSize.depth+.5;
    for (const [id,{outline}] of centers) {
      if (id!=="stage" && insideOutline(x,z,outline)) return {area:id,point};
    }
    return {area:"",point};
  }
  function positionFor(area) {
    return landmarks.get(area).model.position.clone().add(new Vector3(-5.4,.05,2.9));
  }
  function preview(target) {
    const point=target?.point || (target?.area ? positionFor(target.area) : null);
    ring.visible=Boolean(point);
    if (point) {
      ring.position.copy(point);
      ring.position.y+=.045;
      ring.material.color.setHex(target.area ? 0xdf9135 : 0x127875);
    }
    redraw();
  }
  function show(id,area,focus) {
    speaker=characters.actors.find(actor=>actor.id===id);
    const venue=venues.get(area), guide=cast[id];
    card.dataset.area=area;
    card.dataset.guide=id;
    card.querySelector("img").src=portraitSrc(id);
    card.querySelector("[data-speaker]").textContent=words(...guide.name)+" · "+words(...guide.role);
    title.textContent=t(venue.zone.title);
    intro.textContent=words(...venue.intro);
    where.textContent=[t(venue.zone.location),venue.zone.hours].filter(Boolean).join(" · ");
    card.querySelector("a").href="#directory/"+area;
    card.hidden=false;
    project();
    if (focus) card.focus({preventScroll:true});
  }
  function project() {
    if (!speaker || card.hidden) return;
    screen.copy(speaker.root.position).project(camera);
    card.classList.toggle("near-top",screen.y<-.18);
    card.classList.toggle("near-left",screen.x>.1);
  }
  return {targetAt,positionFor,preview,show,dismiss,project};
}
