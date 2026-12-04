import { CylinderGeometry, DirectionalLight, Group, HemisphereLight, OrthographicCamera, Scene, WebGLRenderer } from "three";
import { createGuideModels } from "../assets/family-guides/guide-models.js?v=9";
import { posterInks as ink } from "../assets/family-guides/poster-inks.js";
import { createEnsemblePose } from "./ensemble-poses.js?v=5";

// renderWalkSheet(id) 輸出獨舞圖集，true 輸出互動圖集，傳入曲目代號則輸出該首舞蹈。
// 執行時網頁只播放透明圖集，開啟時間表或地圖都不必再建立 WebGL 畫布。
const tau = 2 * Math.PI;
const teal = 0x205d63, paper = 0xfff1cc, dark = 0x433933;

function group(parent, x = 0, y = 0, z = 0) {
  const node = new Group();
  node.position.set(x, y, z);
  parent.add(node);
  return node;
}

function makeProps(scene, model, body, rig) {
  const { solid, block, disk, oval, stroke } = model;
  const book = group(scene, 0, 1.46, 1.18);
  for (const side of [-1, 1]) {
    const leaf = group(book, side * .56, .06);
    leaf.rotation.z = side * .15;
    solid(leaf, block, teal, 0, 0, 0, 1.16, .94, .15);
    solid(leaf, block, paper, 0, .03, .10, 1.08, .82, .08);
    for (const y of [.19,.01,-.16]) solid(leaf, block, ink.brown, 0, y, .152, .7, .04, .02);
  }
  const turning = group(book, 0, .07, .18);
  solid(turning, block, 0xffe7a2, .50, 0, 0, 1, .76, .025);
  solid(turning, block, ink.coral, .50, .13, .022, .63, .06, .015);

  const flowers = group(scene, 1.53, .02, 1.12);
  solid(flowers, new CylinderGeometry(.45,.29,.52,18), 0xc6533d, 0,.27,0);
  solid(flowers, disk, ink.orange, 0,.52,0,.49,.15,.49);
  const stems = group(flowers,0,.56);
  for (const [x,y,size] of [[-.30,1.37,.83],[.24,1.93,1], [.58,1.08,.65]]) {
    stroke(stems,teal,[[0,0,0],[x*.15,y*.7,0],[x,y,0]],.042);
    oval(stems,0x507950,x-.06,y*.48,.02,.22,.09,.05).rotation.z=.6;
    for (let petal=0;petal<5;petal++) {
      const a=petal*tau/5;
      oval(stems,petal%2 ? 0xef794e : ink.coral,x+Math.sin(a)*.23*size,y+Math.cos(a)*.23*size,.06,.17*size,.18*size,.08);
    }
    oval(stems,ink.gold,x,y,.14,.14*size,.14*size,.075);
  }

  const mic = group(scene,1.18,.05,1.18);
  solid(mic,disk,teal,0,.06,0,.38,.11,.31);
  solid(mic,disk,dark,0,1.22,0,.047,2.28,.047);
  stroke(mic,dark,[[0,2.32,0],[-.16,2.51,0],[-.54,2.54,0]],.05);
  oval(mic,teal,-.56,2.54,0,.31,.12,.13).rotation.z=.15;
  oval(mic,paper,-.77,2.51,.01,.15,.16,.15);
  const notes = [0,1].map(i => {
    const note=group(mic);
    const color=i ? 0xba482f : teal;
    oval(note,color,0,0,0,.16,.104,.055).rotation.z=.26;
    solid(note,block,color,.105,.23,0,.07,.48,.06);
    solid(note,block,color,.208,.43,0,.24,.08,.06).rotation.z=-.35;
    return note;
  });

  const weight = group(rig ? rig.rightArm : body);
  solid(weight,block,paper,0,0,0,1.15,.11,.12);
  for (const side of [-1,1]) {
    for (const [offset,radius,color] of [[.40,.28,teal],[.56,.21,ink.aqua]]) {
      solid(weight,disk,color,side*offset,0,0,radius,.17,radius).rotation.z=Math.PI/2;
    }
  }
  return {book,turning,flowers,stems,mic,notes,weight};
}

function pose(action, fraction, figure) {
  const { body, rig, shoulder, mouth, eyes, props, mascot } = figure;
  const a=fraction*tau, beat=Math.sin(a), swing=Math.cos(a), lift=(1-swing)/2;
  let lean=0, tilt=0, turn=.10, rise=0, stretch=1, step=0, arm=0, shoulderSwing=0;
  let lookX=0,lookY=0;
  body.position.x=0;
  if (action==="run") {
    turn=.72; lean=-.15; tilt=.10; rise=.23*Math.abs(beat); step=.80*beat;
    stretch=1+.045*Math.cos(2*a); shoulderSwing=-.77*beat;
  } else if (action==="hop") {
    const air=Math.max(0,Math.sin(a));
    turn=.41; rise=.91*air; stretch=1+.10*air-.13*Math.max(0,-swing)**3;
    lean=-.10*swing; step=-.48*air; arm=-.75*air; lookY=.65*air;
  } else if (action==="dance") {
    turn=.48*beat; lean=.21*swing; rise=.23*Math.abs(beat); arm=-1.23-.64*swing;
    step=.70*swing; body.position.x=.28*beat; stretch=1+.045*Math.cos(2*a);
  } else if (action==="exercise") {
    lean=.12*beat; stretch=1-.055*lift; arm=-.52-1.79*lift; lookX=-.35; lookY=.25*lift;
  } else if (action==="read") {
    tilt=.14+.07*lift; turn=-.11*swing; arm=-.24; lookY=-.88; lookX=.62*beat;
  } else if (action==="flowers") {
    lean=-.18-.13*lift; turn=.25+.25*lift; tilt=.08*lift; body.position.x=.12*lift;
    lookX=.85; lookY=-.65;
  } else if (action==="sing") {
    turn=.17+.18*beat; lean=-.08+.11*swing; rise=.065*lift; arm=-.49-.35*beat;
    lookX=.52; stretch=1+.035*beat;
  }
  body.position.y=rise;
  body.rotation.set(tilt,turn,lean,"YXZ");
  body.scale.set(1/Math.sqrt(stretch),stretch,1);
  mouth.scale.y=action==="sing" ? .75+1.12*Math.abs(beat) : 1;
  for (const { pupil,rest,travelX,travelY,depthAt } of eyes) {
    const x=rest.x+lookX*travelX, y=rest.y+lookY*travelY;
    pupil.position.set(x,y,depthAt ? depthAt(x,y) : rest.z);
  }
  if (rig) {
    shoulder.rotation.set(shoulderSwing,0,arm);
    rig.legs.forEach((leg,i) => { leg.rotation.x=(i ? -1 : 1)*step; });
    if (rig.skirt) rig.skirt.rotation.x=.10*step;
    rig.keepsake.visible=["run","hop","dance"].includes(action);
  }
  props.book.visible=action==="read";
  props.turning.rotation.y=Math.PI*(.04+.92*lift);
  props.book.rotation.z=-.045*swing;
  props.flowers.visible=action==="flowers";
  props.stems.rotation.z=.095*beat;
  props.mic.visible=action==="sing";
  props.notes.forEach((note,i) => {
    const t=(fraction+i*.5)%1;
    note.position.set(-2.9+.36*Math.sin(t*Math.PI),3.02+1.44*t,0);
    note.rotation.z=.16-.36*t;
    note.scale.setScalar(.46+.75*Math.sin(t*Math.PI));
  });
  props.weight.visible=action==="exercise";
  if (mascot) {
    props.weight.position.set(-1.27,1.30+1.12*lift,1.03);
    props.weight.rotation.z=-.2+.3*lift;
  } else props.weight.position.set(-1.02,1.34,.31);
}

/** 以實際的公仔輸出透明全身照，供導覽卡與無 WebGL 時的首頁使用。 */
export async function renderPrincipalStill(id, portrait=false) {
  const width=448, height=portrait ? 672 : 448;
  const scene=new Scene(),body=group(scene);
  const model=createGuideModels({detail:"portrait"});
  model.addFigure(body,id);
  body.rotation.y=id==="elementary" ? -.16 : .13;
  const top=4.51, bottom=-.12, halfWidth=(top-bottom)*width/height/2;
  const camera=new OrthographicCamera(-halfWidth,halfWidth,top,bottom,.1,30);
  camera.position.set(portrait ? .13 : 0,.02,11);
  const key=new DirectionalLight(0xffeddb,1.60), fill=new DirectionalLight(0xe1ebf2,.75);
  const edge=new DirectionalLight(0xffe0be,1.45);
  key.position.set(-4,7,6);fill.position.set(4,4,4);edge.position.set(1.5,5,-4);
  scene.add(new HemisphereLight(0xfff5e9,0xe0d5cb,1.58),key,fill,edge);
  const renderer=new WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
  try {
    renderer.setClearColor(0,0);renderer.setSize(width,height,false);renderer.render(scene,camera);
    return await new Promise(resolve=>renderer.domElement.toBlob(resolve,"image/webp",.94));
  } finally {renderer.dispose();renderer.forceContextLoss();}
}

// 將校長揮手預算成透明圖集，開啟網站時播放平面動畫即可。
export function renderWelcomeWave(id) {
  const size = 160, frames = 8;
  const renderer = new WebGLRenderer({ alpha:true, antialias:true, preserveDrawingBuffer:true });
  renderer.setSize(size * 2, size * 2, false);
  renderer.setClearColor(0, 0);
  const scene = new Scene(), model = createGuideModels(), body = group(scene);
  const camera = new OrthographicCamera(-2.33, 2.33, 4.42, -.24, .1, 30);
  camera.position.z = 11;
  const light = new DirectionalLight(0xffe8bd, 2.05);
  light.position.set(-4, 8, 7);
  scene.add(light, new HemisphereLight(0xfff7e3, 0xbab3a8, 1.85));
  const rig = model.addFigure(body, id, () => {});
  const shoulder = group(body, -.83, 2.03, .04);
  shoulder.add(rig.rightArm);
  rig.rightArm.position.copy(shoulder.position).multiplyScalar(-1);
  body.rotation.y = id === "elementary" ? .16 : -.13;
  const strip = document.createElement("canvas");
  strip.width = size * frames;
  strip.height = size;
  const ctx = strip.getContext("2d");
  for (let frame = 0; frame < frames; frame++) {
    const beat = Math.sin(tau * frame / frames);
    shoulder.rotation.z = -2.45 - .32 * beat;
    body.rotation.z = .028 * beat;
    renderer.render(scene, camera);
    ctx.drawImage(renderer.domElement, frame * size, 0, size, size);
  }
  renderer.dispose();
  renderer.forceContextLoss();
  return strip.toDataURL("image/webp", .92);
}

export async function renderWalkSheet(id, ensemble=false) {
  const { clips,frames,partnerClips,partnerRows,passGrip,songClips }=window.FamilyDayGuideWalk;
  const song=songClips.find(clip=>clip.name===ensemble);
  if (typeof ensemble==="string" && !song) throw new Error("找不到舞蹈曲目 "+ensemble);
  const actions=song ? [song] : ensemble ? partnerClips : clips.map((clip,row)=>({name:clip.name,frames,row}));
  const tile=ensemble ? 128 : 144;
  const renderer=new WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
  renderer.setSize(tile*1.5,tile*1.5,false);
  renderer.setClearColor(0,0);
  const scene=new Scene(), camera=new OrthographicCamera(-2.98,2.98,5.63,-.33,.1,30);
  camera.position.z=11;
  const key=new DirectionalLight(0xffebd2,2.05);
  key.position.set(-4,8,7);
  scene.add(key,new HemisphereLight(0xfff8ea,0xb8b6ae,1.92));
  const model=createGuideModels(), body=group(scene), eyes=[];
  const rig=model.addFigure(body,id,(pupil,travelX,travelY,depthAt) => {
    eyes.push({pupil,rest:pupil.position.clone(),travelX,travelY,depthAt});
  });
  let animate;
  if (ensemble) {
    animate=createEnsemblePose(model,body,rig,id,eyes,passGrip);
  } else {
    let shoulder;
    if (rig) {
      shoulder=group(body,-.83,2.03,.04);
      shoulder.add(rig.rightArm);
      rig.rightArm.position.copy(shoulder.position).multiplyScalar(-1);
    }
    const figure={body,rig,shoulder,eyes,mouth:body.getObjectByName("guide-mouth"),mascot:!rig,props:makeProps(scene,model,body,rig)};
    animate=(action,fraction)=>pose(action,fraction,figure);
  }
  const sheet=document.createElement("canvas");
  sheet.width=tile*frames; sheet.height=tile*(song ? Math.ceil(song.frames/frames) : ensemble ? partnerRows : clips.length);
  const context=sheet.getContext("2d");
  context.imageSmoothingQuality="high";
  try {
    actions.forEach(({name,frames:count,row:start}) => {
      for (let frame=0;frame<count;frame++) {
        animate(name,frame/count);
        renderer.render(scene,camera);
        const row=start+Math.floor(frame/frames);
        context.drawImage(renderer.domElement,(frame%frames)*tile,row*tile,tile,tile);
      }
    });
    return await new Promise(resolve=>sheet.toBlob(resolve,"image/webp",.86));
  } finally {
    const geometries=new Set(),materials=new Set();
    scene.traverse(node=>{ if(node.isMesh){ geometries.add(node.geometry); materials.add(node.material); } });
    for(const item of [...geometries,...materials]) item.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }
}
