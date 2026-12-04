(function () {
  "use strict";

  const { t } = window.FamilyDayI18n;

  function create(section, regions, { mode, areaId, arrivalFocus, festivalMotion, onSelect, onTalk, onIntroduce, onModeChange }) {
    const stage = section.querySelector(".directory-map-stage");
    const imageView = section.querySelector(".directory-map-view");
    const modelView = section.querySelector(".directory-map-model");
    const modelStatus = section.querySelector("[data-model-status]");
    const effectsButton = section.querySelector("[data-map-effects]");
    const effectsPlay = effectsButton.querySelector("[data-effects-play]");
    const effectsPause = effectsButton.querySelector("[data-effects-pause]");
    const imageHint = section.querySelector("[data-image-hint]");
    const modelHint = section.querySelector("[data-model-hint]");
    const planHint = section.querySelector("[data-plan-hint]");
    const extras = section.querySelector(".map-extras");
    const board = section.querySelector(".directory-map-figure");
    const panel = section.querySelector(".directory-map-canvas");
    const expandButton = section.querySelector("[data-map-expand]");
    const venueJump = section.querySelector("[data-map-jump]");
    const expanded = document.createElement("dialog");
    expanded.className = "map-expanded-dialog";
    expanded.setAttribute("aria-label", t("地圖導覽"));
    const layers = [...section.querySelectorAll("[data-map-layer]")];
    const views = [...section.querySelectorAll("[data-map-view]")];
    const topView = section.querySelector('[data-map-view="top"]');
    const leaders = new Map([...section.querySelectorAll("[data-map-leader]")].map(leader => [leader.dataset.mapLeader, leader]));
    const controls = [...section.querySelectorAll("[data-map-control]")];
    const areas = [...section.querySelectorAll("[data-map-area]")];
    const minZoom = 1;
    const maxZoom = 2.8;
    const focusZoom = 1.78;
    const widthToHeight = 1274 / 932;
    const centers = new Map(regions.map(([id, polygon, label, guide, plan]) => {
      const points = polygon.split(",").map(pair => pair.trim().split(/\s+/).map(value => parseFloat(value) / 100));
      const [x, y] = points.reduce((sum, point) => [
        sum[0] + point[0] / points.length, sum[1] + point[1] / points.length
      ], [0, 0]);
      const outline = guide ? guide.map(([u, v]) => [u / 100, v / 100]) : points;
      return [id, { x, y, outline, labelX: label[0] / 100, labelY: label[1] / 100, plan }];
    }));
    const camera = { x: .5, y: .5, zoom: minZoom };
    const pointers = new Map();
    const listeners = new AbortController();
    const { signal } = listeners;
    const clamp = (value, minimum, maximum) => Math.max(minimum, Math.min(maximum, value));
    let width = 1;
    let height = 1;
    let selectedArea = null;
    let lastGesture = null;
    let dragged = false;
    let ignoreClickUntil = 0;
    let frame = 0;
    let model = null;
    let modelState = "idle";

    venueJump.addEventListener("change",()=>onSelect(venueJump.value),{signal});

    function closeExtras(restoreFocus) {
      if (!extras.open) return;
      extras.open = false;
      if (restoreFocus) extras.querySelector("summary").focus({preventScroll:true});
    }
    document.addEventListener("pointerdown", event => {
      if (!extras.contains(event.target)) closeExtras(false);
    }, {signal});
    extras.addEventListener("keydown", event => {
      if (event.key !== "Escape" || !extras.open) return;
      event.preventDefault();
      event.stopPropagation();
      closeExtras(true);
    }, {signal});
    extras.addEventListener("click", event => {
      if (event.target.closest("button")) closeExtras(true);
    }, {signal});

    function updateExpandButton(open) {
      const {words} = window.FamilyDayGuides;
      const label = open ? words("收合地圖","Close expanded map") : words("展開地圖","Expand map");
      expandButton.setAttribute("aria-expanded",String(open));
      expandButton.setAttribute("aria-label",label);
      expandButton.title = label;
      expandButton.querySelector("[data-expand-text]").textContent=label;
      expandButton.querySelector("[data-expand-icon]").hidden=open;
      expandButton.querySelector("[data-collapse-icon]").hidden=!open;
    }

    function restorePanel() {
      if (panel.parentElement !== expanded) return;
      section.prepend(panel);
      expanded.remove();
      updateExpandButton(false);
      if (section.isConnected) expandButton.focus({preventScroll:true});
    }

    function closeExpanded() {
      if (expanded.open) expanded.close();
      restorePanel();
    }

    expanded.addEventListener("close", () => { if (!expanded.open) restorePanel(); }, {signal});
    expandButton.addEventListener("click", () => {
      if (expanded.open) { closeExpanded(); return; }
      section.append(expanded);
      expanded.append(panel);
      updateExpandButton(true);
      expanded.showModal();
      expandButton.focus({preventScroll:true});
    }, {signal});

    function setZoomControls(zoom, minimum, maximum) {
      for (const control of controls) {
        if (control.dataset.mapControl === "in") control.disabled = zoom >= maximum;
        if (control.dataset.mapControl === "out") control.disabled = zoom <= minimum;
      }
    }

    function renderCamera() {
      section.style.setProperty("--map-zoom", camera.zoom);
      section.style.setProperty("--map-label-scale", Math.min(1, 1.12 / camera.zoom));
      board.style.setProperty("--map-move-x", (.5 - camera.x) * width + "px");
      board.style.setProperty("--map-move-y", (.5 - camera.y) * height + "px");
      if (!imageView.hidden) setZoomControls(camera.zoom, minZoom, maxZoom);
    }

    function imageFrameWidth() {
      const padding = stage.clientWidth < 450 ? 6 : 10;
      return Math.max(1, Math.min(stage.clientWidth - 2 * padding, (stage.clientHeight - 2 * padding) * widthToHeight));
    }

    function resize() {
      width = imageFrameWidth();
      height = width / widthToHeight;
      section.classList.toggle("map-plan-compact", width <= 396);
      section.style.setProperty("--map-width", width + "px");
      section.style.setProperty("--map-height", height + "px");
      for (const [id, leader] of leaders) {
        const point = centers.get(id);
        const dx = (point.labelX - point.x) * width;
        const dy = (point.labelY - point.y) * height;
        leader.style.left = point.x * 100 + "%";
        leader.style.top = point.y * 100 + "%";
        leader.style.width = Math.hypot(dx, dy) + "px";
        leader.style.transform = "rotate(" + Math.atan2(dy, dx) + "rad)";
      }
      renderCamera();
    }

    function updateView() {
      const view = section.dataset.mapMode;
      const wantsModel = view !== "flat";
      const showModel = wantsModel && model !== null;
      if (showModel) model.setPerspective(view, modelView.hidden);
      topView.hidden = model === null;
      imageView.hidden = showModel;
      modelView.hidden = !showModel;
      imageHint.hidden = showModel;
      modelHint.hidden = !showModel || view === "top";
      planHint.hidden = !showModel || view !== "top";
      effectsButton.hidden = !showModel;
      modelStatus.textContent = wantsModel && modelState === "loading" ? t("載入 3D 地圖…")
        : wantsModel && modelState === "unavailable" ? t("目前使用立體示意圖") : "";
      model?.setVisible(showModel);
      if (!showModel) renderCamera();
    }

    function updateEffectsButton(enabled) {
      effectsButton.setAttribute("aria-pressed", String(enabled));
      effectsButton.title = t(enabled ? "暫停節慶動畫" : "播放節慶動畫");
      effectsPlay.hidden = enabled;
      effectsPause.hidden = !enabled;
    }

    function showImageFallback() {
      model?.destroy();
      model = null;
      modelState = "unavailable";
      if (section.dataset.mapMode === "top") {
        setMode("flat");
        onModeChange("flat");
        return;
      }
      updateView();
    }

    async function loadModel() {
      modelState = "loading";
      updateView();
      try {
        const { createDirectoryScene } = await import("./directory-scene.js?v=31-chairman-q-principals");
        if (signal.aborted) return;
        model = createDirectoryScene(modelView, centers, {
          imageFrameWidth, festivalMotion, onSelect, onTalk, onIntroduce, onZoomChange: setZoomControls,
          onEffectsChange: updateEffectsButton, onUnavailable: showImageFallback
        });
        if (!model) {
          showImageFallback();
          return;
        }
        modelState = "ready";
        const arriving = arrivalFocus && selectedArea === areaId && section.dataset.mapMode === "depth";
        model.setArea(arriving ? "" : selectedArea, false);
        updateView();
        if (arriving) model.setArea(selectedArea);
      } catch (error) {
        if (signal.aborted) return;
        console.warn("3D 校園地圖載入失敗。", error);
        showImageFallback();
      }
    }

    function setMode(value) {
      const flat = value === "flat";
      const next = flat || value === "top" ? value : "depth";
      const modeChanged = section.dataset.mapMode !== next;
      section.dataset.mapMode = next;
      for (const button of views) {
        button.setAttribute("aria-pressed", String(button.dataset.mapView === next));
      }
      for (const layer of layers) layer.hidden = layer.dataset.mapLayer !== (flat ? "flat" : "depth");
      if (modeChanged) focusImage();
      if (!flat && modelState === "idle") loadModel();
      else updateView();
    }

    function focusImage() {
      const center = centers.get(selectedArea);
      const labelWeight = section.dataset.mapMode === "depth" ? .42 : 0;
      camera.x = center ? center.x + (center.labelX - center.x) * labelWeight : .5;
      camera.y = center ? center.y + (center.labelY - center.y) * labelWeight : .5;
      if (center && section.dataset.mapMode === "flat") {
        const label = section.classList.contains("map-plan-compact") ? center.plan.narrowLabel : center.plan.label;
        camera.x = label[0] / 100;
        camera.y = label[1] / 100;
      }
      camera.zoom = center ? focusZoom : minZoom;
      renderCamera();
    }

    function setArea(id, { force = false, focus = true } = {}) {
      if (!force && selectedArea === id) return;
      selectedArea = id;
      venueJump.value=id;
      for (const area of areas) {
        const active = area.dataset.mapArea === id;
        if (area.tagName === "BUTTON") area.setAttribute("aria-pressed", String(active));
        else if (active) area.setAttribute("aria-current", "location");
        else area.removeAttribute("aria-current");
      }
      for (const [areaId, leader] of leaders) leader.dataset.active = String(areaId === id);
      if (focus) focusImage();
      model?.setArea(id, true, focus);
    }

    function gesture() {
      const [first, second] = pointers.values();
      if (!first) return null;
      if (!second) return { ...first, distance: 0 };
      return {
        x: (first.x + second.x) / 2, y: (first.y + second.y) / 2,
        distance: Math.hypot(first.x - second.x, first.y - second.y)
      };
    }

    function moveCamera(previous, next, multiplier) {
      const rect = stage.getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      const zoom = clamp(camera.zoom * multiplier, minZoom, maxZoom);
      const inset = .42 / zoom;
      camera.x = clamp(camera.x + (previous.x - x) / (width * camera.zoom) - (next.x - x) / (width * zoom), inset, 1 - inset);
      camera.y = clamp(camera.y + (previous.y - y) / (height * camera.zoom)
        - (next.y - y) / (height * zoom), inset, 1 - inset);
      camera.zoom = zoom;
      if (!frame) frame = requestAnimationFrame(() => {
        frame = 0;
        renderCamera();
      });
    }

    imageView.addEventListener("pointerdown", event => {
      if (event.button !== 0 || pointers.size >= 2) return;
      if (!pointers.size) dragged = false;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      lastGesture = gesture();
    }, { signal });
    imageView.addEventListener("pointermove", event => {
      if (!pointers.has(event.pointerId)) return;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      const next = gesture();
      const movement = Math.hypot(next.x - lastGesture.x, next.y - lastGesture.y);
      if (!dragged && movement < 5 && Math.abs(next.distance - lastGesture.distance) < 5) return;
      dragged = true;
      section.dataset.mapDragging = "true";
      if (!imageView.hasPointerCapture(event.pointerId)) imageView.setPointerCapture(event.pointerId);
      const ratio = next.distance && lastGesture.distance ? next.distance / lastGesture.distance : 1;
      moveCamera(lastGesture, next, ratio);
      lastGesture = next;
    }, { signal });

    function finishGesture(event) {
      if (!pointers.delete(event.pointerId)) return;
      lastGesture = gesture();
      if (pointers.size) return;
      if (dragged) ignoreClickUntil = performance.now() + 220;
      section.dataset.mapDragging = "false";
    }

    imageView.addEventListener("pointerup", finishGesture, { signal });
    imageView.addEventListener("pointercancel", finishGesture, { signal });
    imageView.addEventListener("pointerleave", event => {
      if (!imageView.hasPointerCapture(event.pointerId)) finishGesture(event);
    }, { signal });
    imageView.addEventListener("lostpointercapture", event => {
      if (event.target === imageView) finishGesture(event);
    }, { signal });
    imageView.addEventListener("wheel", event => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      const point = { x: event.clientX, y: event.clientY };
      moveCamera(point, point, Math.exp(-event.deltaY * .0025));
    }, { passive: false, signal });

    section.addEventListener("click", event => {
      const area = event.target.closest("[data-map-area]");
      const view = event.target.closest("[data-map-view]");
      const control = event.target.closest("[data-map-control]");
      if (area) {
        if (imageView.contains(area) && event.detail && performance.now() < ignoreClickUntil) return;
        onSelect(area.dataset.mapArea);
      } else if (view) {
        setMode(view.dataset.mapView);
        onModeChange(section.dataset.mapMode);
      } else if (effectsButton.contains(event.target)) {
        festivalMotion.toggle();
      } else if (control?.dataset.mapControl === "reset") {
        model?.fitOverview();
        onSelect("");
      } else if (control) {
        const multiplier = control.dataset.mapControl === "in" ? 1.25 : .8;
        if (!modelView.hidden) {
          model.zoomBy(multiplier);
          return;
        }
        camera.zoom = clamp(camera.zoom * multiplier, minZoom, maxZoom);
        if (camera.zoom === minZoom) camera.x = camera.y = .5;
        renderCamera();
      }
    }, { signal });

    setMode(mode);
    resize();
    setArea(areaId);
    const observer = new ResizeObserver(resize);
    observer.observe(stage);
    const minimumVisibleRatio = .999;
    const markerVisibility = new IntersectionObserver(entries => {
      for (const { target, intersectionRatio } of entries) {
        const outside = intersectionRatio < minimumVisibleRatio;
        target.dataset.mapOffscreen = String(outside);
        leaders.get(target.dataset.mapArea).hidden = outside;
      }
    }, { root: stage, rootMargin: "-2px", threshold: minimumVisibleRatio });
    for (const marker of section.querySelectorAll(".directory-scene-marker")) markerVisibility.observe(marker);
    function focusGuide(action) {
      if (!model || modelView.hidden) return;
      model.setTalking("");
      if (section.dataset.mapMode==="top") {
        setMode("depth");
        onModeChange("depth");
      }
      if (!expanded.open) stage.scrollIntoView({block:"nearest"});
      modelView.querySelector("canvas").focus({preventScroll:true});
      action(model);
    }
    return {
      setArea,
      areaForGuide(id) { return (!modelView.hidden && model?.areaForGuide(id)) || selectedArea; },
      setTalking(id) {model?.setTalking(id);},
      activityName(id) {return !modelView.hidden && model ? model.activityName(id) : "";},
      watchGuide(id) {focusGuide(scene => scene.watchGuide(id));},
      placeGuide(id,stationId) {focusGuide(scene => scene.placeGuide(id,stationId));},
      visitGuide(id,area) {focusGuide(scene => scene.standGuide(id,area));},
      isParked(id) {return model?.isParked(id) || false;},
      resumeGuide(id) {focusGuide(scene => scene.resumeGuide(id));},
      destroy() {
        if (expanded.open) closeExpanded();
        observer.disconnect();
        markerVisibility.disconnect();
        listeners.abort();
        cancelAnimationFrame(frame);
        model?.destroy();
      }
    };
  }

  window.FamilyDayMap = { create };
})();
