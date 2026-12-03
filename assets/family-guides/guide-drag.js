import { MathUtils, Raycaster, Vector2, Vector3 } from "three";

// 角色抓取和地圖平移共用畫布，只有從角色起手的指標才由這裡接手。
export function bindGuideDrag(view, { camera, characters, controls, pick, tour, hitsOrca, onTalk, onPlace, onStand, onLift, redraw, signal }) {
  const { cast, props, venues, words } = window.FamilyDayGuides;
  const canvas = view.querySelector("canvas");
  const tray = document.createElement("div");
  tray.className = "guide-drop-tray";
  tray.hidden = true;
  tray.setAttribute("aria-hidden", "true");
  const caption = document.createElement("strong");
  caption.textContent = words("玩道具", "Try a prop");
  const propRow=document.createElement("div"), venueRow=document.createElement("div");
  propRow.className=venueRow.className="guide-drop-row";
  propRow.append(caption);
  const venueCaption=document.createElement("strong");
  venueCaption.textContent=words("聽導覽","Take a tour");
  venueRow.append(venueCaption);
  const venueChips=new Map();
  for (const [area,venue] of venues) {
    const chip=document.createElement("span");
    chip.dataset.dropArea=area;
    chip.textContent=words(...venue.short);
    chip.title=window.FamilyDayI18n.t(venue.zone.title);
    venueChips.set(area,chip);
    venueRow.append(chip);
  }
  tray.append(propRow,venueRow);
  const message = document.createElement("div");
  message.className = "guide-placement-message";
  message.setAttribute("role", "status");
  view.append(tray, message);
  const token = document.createElement("span");
  token.className = "guide-carry-token";
  token.setAttribute("aria-hidden","true");
  token.textContent="✋";
  token.hidden = true;
  view.append(token);
  const markers = [];
  for (const [id, duty] of characters.duties) {
    const chip = document.createElement("span");
    chip.dataset.dropStation = id;
    chip.textContent = words(...props[id]);
    propRow.append(chip);
    const pin = chip.cloneNode(true);
    pin.className = "guide-drop-pin";
    pin.setAttribute("aria-hidden", "true");
    pin.hidden = true;
    view.append(pin);
    markers.push({ id, pin, chip, station: duty.station.group, point: new Vector3() });
  }
  const orcaChip=document.createElement("span");
  orcaChip.dataset.dropStation="orca";
  orcaChip.textContent=words(...props.orca);
  propRow.append(orcaChip);

  const ray = new Raycaster(), pointer = new Vector2();
  const carried=new Vector3();
  let gesture = null, messageTimer = 0, hover = "";
  function project() {
    if (!gesture?.lifted) return;
    const width = view.clientWidth, height = view.clientHeight;
    for (const marker of markers) {
      marker.station.getWorldPosition(marker.point);
      marker.point.y += 3.7;
      marker.point.project(camera);
      const x = (marker.point.x + 1) * width / 2, y = (1 - marker.point.y) * height / 2;
      marker.pin.hidden = Math.abs(marker.point.z) >= 1 || x < 30 || x > width - 30 || y < 28 || y > height - 32;
      marker.pin.style.left = x + "px";
      marker.pin.style.top = y + "px";
    }
  }
  const stations=markers.map(marker=>marker.station);
  function setHover(target) {
    const id=target?.station || target?.area || "";
    if (id!==hover) {
      hover=id;
      for (const {id:key,pin,chip} of markers) {
        pin.classList.toggle("is-target",id===key);
        chip.classList.toggle("is-target",id===key);
      }
      for (const [area,chip] of venueChips) chip.classList.toggle("is-target",area===id);
      orcaChip.classList.toggle("is-target",id==="orca");
      for (const label of view.querySelectorAll("[data-model-label]")) label.classList.toggle("is-drop-target",label.dataset.mapArea===id);
    }
    tour.preview(target);
  }
  function setRay(x, y) {
    const rect = canvas.getBoundingClientRect();
    pointer.set((x - rect.left) / rect.width * 2 - 1, 1 - (y - rect.top) / rect.height * 2);
    ray.setFromCamera(pointer, camera);
  }
  function destination(x,y,surface) {
    const target = document.elementFromPoint(x, y);
    if (!target || !view.contains(target)) return null;
    const station=target.closest("[data-drop-station]");
    if (station) return {station:station.dataset.dropStation};
    const venue=target.closest("[data-drop-area]");
    if (venue) return {area:venue.dataset.dropArea};
    if (target.closest(".guide-drop-tray")) return null;
    setRay(x,y);
    const label=target.closest("[data-model-label]");
    if ((target===canvas || label) && hitsOrca(ray)) return {station:"orca"};
    if (label) return tour.targetAt(ray,label.dataset.mapArea,surface);
    let object=ray.intersectObjects(stations,true)[0]?.object;
    while (object && !object.userData.stationGuide) object=object.parent;
    return object ? {station:object.userData.stationGuide} : tour.targetAt(ray,"",surface);
  }
  function moveToken(x, y) {
    const rect = view.getBoundingClientRect();
    const left = MathUtils.clamp(x - rect.left + 12, 4, rect.width - 38);
    const top = MathUtils.clamp(y - rect.top - 43, 2, rect.height - 38);
    token.style.transform = `translate(${left}px, ${top}px)`;
  }
  function begin() {
    if (!gesture || gesture.lifted) return;
    const actor = characters.lift(gesture.id);
    if (!actor) return;
    gesture.lifted = true;
    gesture.radius=actor.carryRadius;
    const rect=canvas.getBoundingClientRect();
    const feet=carried.copy(actor.root.position).project(camera);
    gesture.offsetX=rect.left+(feet.x+1)*rect.width/2-gesture.x;
    gesture.offsetY=rect.top+(1-feet.y)*rect.height/2-gesture.y;
    carried.copy(actor.root.position);
    carried.y=tour.carryHeight(carried,gesture.radius);
    characters.moveHeld(carried);
    view.dataset.carrying = actor.id;
    tray.hidden = false;
    token.hidden = false;
    moveToken(gesture.x,gesture.y);
    message.textContent = "";
    onLift();
    project();
    redraw();
  }
  function clear() {
    if (!gesture) return;
    const { pointerId, timer } = gesture;
    gesture = null;
    clearTimeout(timer);
    characters.release();
    controls.enabled = true;
    delete view.dataset.carrying;
    tray.hidden = true;
    token.hidden = true;
    setHover(null);
    for (const marker of markers) marker.pin.hidden = true;
    if (view.hasPointerCapture(pointerId)) view.releasePointerCapture(pointerId);
    redraw();
  }
  function showMessage(text) {
    clearTimeout(messageTimer);
    message.textContent = text;
    messageTimer = setTimeout(() => { message.textContent = ""; }, 3400);
  }
  function announce(id, activity) {
    showMessage(words(...cast[id].name) + " · " + activity);
  }
  const capture = { capture: true, signal };
  view.addEventListener("contextmenu", event => { if (gesture) event.preventDefault(); }, capture);
  view.addEventListener("pointerdown", event => {
    if (gesture && event.pointerId !== gesture.pointerId) { clear(); return; }
    if (event.button !== 0 || !event.isPrimary || !controls.enabled) return;
    const beacon = event.target.closest(".guide-beacon");
    const id = beacon?.dataset.guide || (event.target === canvas && pick(event)?.guideId);
    if (!id) return;
    event.preventDefault();
    event.stopPropagation();
    controls.enabled = false;
    gesture = { id, pointerId: event.pointerId, x: event.clientX, y: event.clientY, lastX: event.clientX, travel: 0, lifted: false };
    gesture.timer = setTimeout(begin, 255);
    view.setPointerCapture(event.pointerId);
  }, capture);
  view.addEventListener("pointermove", event => {
    if (gesture?.pointerId !== event.pointerId) return;
    event.preventDefault();
    event.stopPropagation();
    gesture.travel=Math.max(gesture.travel,Math.hypot(event.clientX-gesture.x,event.clientY-gesture.y));
    if (gesture.travel>=6) {
      gesture.moved = true;
      if (!gesture.lifted) begin();
    }
    if (!gesture.lifted) return;
    moveToken(event.clientX, event.clientY);
    const under=document.elementFromPoint(event.clientX,event.clientY);
    if (under===canvas || under?.closest("[data-model-label]")) {
      setRay(event.clientX,event.clientY);
      if (hitsOrca(ray)) {
        const id=gesture.id;
        clear();
        onPlace(id,"orca");
        return;
      }
    }
    // 抓住頭或手都從原位起步，短距離內將腳下的預覽對齊指標落點。
    const keep=1-MathUtils.smoothstep(gesture.travel,0,32);
    setRay(event.clientX+gesture.offsetX*keep,event.clientY+gesture.offsetY*keep);
    const surface=tour.groundAt(ray);
    if(surface) {
      carried.copy(surface);
      carried.y=tour.carryHeight(surface,gesture.radius);
      characters.moveHeld(carried,event.clientX-gesture.lastX);
    }
    gesture.lastX=event.clientX;
    setHover(destination(event.clientX,event.clientY,keep===0 ? surface : undefined));
    redraw();
  }, capture);
  view.addEventListener("pointerup", event => {
    if (gesture?.pointerId !== event.pointerId) return;
    event.preventDefault();
    event.stopPropagation();
    const { id, lifted, moved } = gesture;
    const target = lifted && moved && destination(event.clientX, event.clientY);
    clear();
    if (target?.station) onPlace(id,target.station);
    else if (target) onStand(id,target.area,target.point);
    else if (!lifted) onTalk(id);
    else if (moved) showMessage(words("角色已回到原位", "The guide is back in place."));
  }, capture);
  for (const type of ["pointercancel", "lostpointercapture"]) view.addEventListener(type, event => {
    if (gesture?.pointerId === event.pointerId) clear();
  }, capture);
  view.addEventListener("click", event => {
    if (event.detail > 0 && event.target.closest(".guide-beacon")) {
      event.preventDefault();
      event.stopPropagation();
    }
  }, capture);
  window.addEventListener("keydown", event => {
    if (gesture && event.key === "Escape") { event.preventDefault(); event.stopPropagation(); clear(); }
  }, capture);
  window.addEventListener("blur", clear, { signal });
  document.addEventListener("visibilitychange", () => { if (document.hidden) clear(); }, { signal });
  signal.addEventListener("abort", () => {
    clear();
    clearTimeout(messageTimer);
    tray.remove();
    message.remove();
    token.remove();
    for (const marker of markers) marker.pin.remove();
  }, { once: true });
  return { project, cancel: clear, announce };
}
