(() => {
  "use strict";
  const words=(zh,en)=>window.FamilyDayI18n?.language==="en" ? en : zh;
  const preferenceKey="familyday-dance-music";
  const Context=window.AudioContext || window.webkitAudioContext;
  const buffers=new Map();
  let enabled=false, audio=null, current=null, playback=null;
  try { enabled=Boolean(Context) && sessionStorage.getItem(preferenceKey)==="on"; } catch { /* 本頁仍可切換。 */ }

  function setting() {
    return `<label class="dance-sound-setting"><input type="checkbox" role="switch" data-dance-sound ${enabled ? "checked" : ""} ${Context ? "" : "disabled"}>${words("舞蹈配樂","Dance music")}</label>`;
  }

  function wake(entry) {
    if (entry?.onReady) queueMicrotask(()=>{ if (current===entry) entry.onReady(); });
  }

  function releaseClock(run) {
    if (playback!==run || !run.hold) return;
    run.hold=false;
    clearTimeout(run.deadline);
    wake(run.entry);
  }

  function decoded(file) {
    let buffer=buffers.get(file);
    if (!buffer) {
      buffer=fetch(file).then(response=>{
        if (!response.ok) throw new Error("無法載入舞蹈配樂");
        return response.arrayBuffer();
      }).then(bytes=>audio.decodeAudioData(bytes)).catch(error=>{
        if (buffers.get(file)===buffer) buffers.delete(file);
        throw error;
      });
      // 每支都是短舞曲，只保留最近三首的解碼資料。
      if (buffers.size>=3) buffers.delete(buffers.keys().next().value);
    }
    buffers.delete(file);
    buffers.set(file,buffer);
    return buffer;
  }

  function stop() {
    const run=playback;
    playback=null;
    if (!run) return;
    clearTimeout(run.deadline);
    if (run.source) { run.source.stop(); run.source.disconnect(); }
  }

  function resumeAudio() {
    if (enabled && audio && audio.state!=="running") return audio.resume();
    return Promise.resolve();
  }

  function start() {
    const entry=current, track=entry?.dance.music;
    if (!enabled || !Context || !track?.file || document.hidden) return;
    audio ||= new Context();
    const run={entry, hold:entry.time()<.18};
    playback=run;
    // 只在起舞時等第一拍。中途開聲或從別頁返回，都從當下的舞姿接續。
    if (run.hold) run.deadline=setTimeout(()=>releaseClock(run),1500);
    Promise.all([decoded(track.file),resumeAudio()]).then(([buffer])=>{
      if (playback!==run) return;
      const elapsed=entry.time(), offset=(track.start ?? 0)+elapsed;
      const length=Math.min(entry.dance.seconds-elapsed,buffer.duration-offset);
      if (length>0) {
        // 解碼後直接從取樣位置播放，也適用於不支援 HTTP Range 的靜態網站。
        const source=audio.createBufferSource(), volume=audio.createGain();
        source.buffer=buffer;
        volume.gain.value=.68;
        source.connect(volume).connect(audio.destination);
        source.onended=()=>{ source.disconnect(); volume.disconnect(); };
        run.source=source;
        source.start(0,offset,length);
      }
      releaseClock(run);
    }).catch(()=>releaseClock(run));
  }

  function follow(owner,dance,time,onReady) {
    if (current?.owner===owner && current.dance===dance) return;
    stop();
    current={owner,dance,time,onReady};
    start();
  }

  function release(owner) {
    if (current?.owner!==owner) return;
    current=null;
    stop();
  }

  function setEnabled(value) {
    enabled=Boolean(Context) && value;
    try { sessionStorage.setItem(preferenceKey,enabled ? "on" : "off"); } catch { /* 本頁仍會套用。 */ }
    for (const input of document.querySelectorAll("[data-dance-sound]")) input.checked=enabled;
    stop();
    if (enabled) { audio ||= new Context(); resumeAudio().catch(()=>{}); }
    start();
    wake(current);
  }

  document.addEventListener("change",event=>{
    if (event.target.matches("[data-dance-sound]")) setEnabled(event.target.checked);
  });
  // 已開聲的分頁重新整理後，手機可能要再觸碰一次才能恢復音訊。
  document.addEventListener("click",()=>{resumeAudio().catch(()=>{});},{capture:true,passive:true});
  document.addEventListener("visibilitychange",()=>{ if (document.hidden && current) release(current.owner); });
  window.addEventListener("pagehide",()=>{ if (current) release(current.owner); });
  window.FamilyDayDanceSound={setting,follow,release,waiting:owner=>current?.owner===owner && Boolean(playback?.hold),
    supported:Boolean(Context), get enabled() { return enabled; }};
})();
