import {
  CanvasTexture, DataTexture, DirectionalLight, EquirectangularReflectionMapping, LatheGeometry,
  HemisphereLight, Mesh, MeshBasicMaterial, MeshStandardMaterial, OrthographicCamera, PCFShadowMap,
  PlaneGeometry, RGBAFormat, Scene, ShadowMaterial, SRGBColorSpace, Vector2, Vector3, WebGLRenderer
} from "three";
import { OrbitControls } from "../../../vendor/three/OrbitControls.js";
import { createDirectorSun } from "./model.js?v=2";

function background() {
  const paper=document.createElement("canvas"); paper.width=paper.height=512;
  const ctx=paper.getContext("2d"), g=ctx.createRadialGradient(125,125,8,325,315,485);
  g.addColorStop(0,"#e4e5cc"); g.addColorStop(.55,"#cbd0b7"); g.addColorStop(1,"#9fae98");
  ctx.fillStyle=g; ctx.fillRect(0,0,512,512);
  const pixels=ctx.getImageData(0,0,512,512);
  for(let i=0;i<pixels.data.length;i+=4) {
    const n=((Math.imul(i+83,1103515245)>>>28)%5)-2;
    for(let c=0;c<3;c++) pixels.data[i+c]+=n*.46;
  }
  ctx.putImageData(pixels,0,0);
  const tex=new CanvasTexture(paper); tex.colorSpace=SRGBColorSpace;return tex;
}

// 寬面柔光箱在金屬鏡框、髮絲和手錶上留下方向一致的反光。
function studioReflections() {
  const w=128,h=64,data=new Uint8Array(w*h*4);
  for(let y=0;y<h;y++) for(let x=0;x<w;x++){
    const u=x/w,v=y/h,i=(y*w+x)*4;
    const panel=(cx,cy,rx,ry)=>Math.exp(-(((u-cx)/rx)**4+((v-cy)/ry)**4));
    const light=38+53*Math.sin(v*Math.PI)+147*panel(.68,.63,.072,.19)+108*panel(.18,.6,.09,.17)+63*panel(.42,.8,.22,.13);
    data.set([Math.min(255,light*1.03),Math.min(255,light),Math.min(255,light*.94),255],i);
  }
  const tex=new DataTexture(data,w,h,RGBAFormat); tex.colorSpace=SRGBColorSpace;
  tex.mapping=EquirectangularReflectionMapping; tex.needsUpdate=true;return tex;
}

function contact(parent,x,z,y,width,depth,opacity) {
  const canvas=document.createElement("canvas");canvas.width=canvas.height=128;
  const ctx=canvas.getContext("2d"),g=ctx.createRadialGradient(64,64,4,64,64,62);
  g.addColorStop(0,"rgba(48,35,24,.9)"); g.addColorStop(.52,"rgba(52,42,30,.42)"); g.addColorStop(1,"rgba(52,42,30,0)");
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
  const shadow=new Mesh(new PlaneGeometry(width,depth),new MeshBasicMaterial({map:new CanvasTexture(canvas),transparent:true,opacity,depthWrite:false}));
  shadow.rotation.x=-Math.PI/2;shadow.position.set(x,y,z);parent.add(shadow);
}

function plinth(scene) {
  const profile=[[0,0],[.87,0],[.905,.006],[.927,.025],[.936,.048],[.936,.112],
    [.930,.132],[.914,.149],[.888,.157],[0,.157]].map(([r,y])=>new Vector2(r,y));
  const slab=new Mesh(new LatheGeometry(profile,128),new MeshStandardMaterial({color:0xe9d9be,roughness:.76}));
  slab.scale.z=.72;slab.position.x=-.04;
  slab.castShadow=slab.receiveShadow=true; scene.add(slab);
  contact(scene,-.04,.02,.002,2.62,1.62,.30);
  for(const x of [-.17,.06])contact(scene,x,.05,.159,.38,.56,.41);
  const floor=new Mesh(new PlaneGeometry(200,200),new ShadowMaterial({color:0x58684e,opacity:.045}));
  floor.rotation.x=-Math.PI/2; floor.receiveShadow=true;scene.add(floor);
}

function lights(scene) {
  scene.add(new HemisphereLight(0xfff7ee,0xe6d6cd,1.27));
  const key=new DirectionalLight(0xffefdd,1.48);
  key.position.set(-3.4,7.5,5.4);key.target.position.set(0,2.3,0);key.castShadow=true;
  key.shadow.mapSize.set(2048,2048);Object.assign(key.shadow.camera,{left:-2.9,right:2.9,top:3.3,bottom:-3.3,near:.2,far:17});
  key.shadow.normalBias=.006;key.shadow.bias=-.00015;key.shadow.radius=3;
  scene.add(key,key.target);
  const fill=new DirectionalLight(0xe1ebef,.60);fill.position.set(3.1,3.5,4);scene.add(fill);
  const bounce=new DirectionalLight(0xffe1d3,.49);bounce.position.set(-.5,-2.5,4);scene.add(bounce);
  const edge=new DirectionalLight(0xffe3bb,1.37);edge.position.set(2.1,5,-3);scene.add(edge);
}

function openStudio() {
  const stage=document.querySelector(".stage"),status=document.querySelector("#status");
  const renderer=new WebGLRenderer({antialias:true,alpha:false,powerPreference:"low-power"});
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=PCFShadowMap;renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  const scene=new Scene(); scene.background=background();scene.environment=studioReflections();scene.environmentIntensity=.62;
  lights(scene);plinth(scene);
  const figure=createDirectorSun();figure.position.y=.158;scene.add(figure);
  figure.traverse(part=>{if(part.isMesh)part.receiveShadow=false;});
  const camera=new OrthographicCamera(-2,2,2,-2,.1,70),canvas=renderer.domElement;
  canvas.tabIndex=0;canvas.setAttribute("aria-label","慧璟總監立體公仔，可用左右方向鍵旋轉，Home 鍵回到全身正面");
  const controls=new OrbitControls(camera,canvas);
  controls.enablePan=false;controls.minZoom=.7;controls.maxZoom=3.5;controls.rotateSpeed=.72;
  controls.minPolarAngle=Math.PI*.30;controls.maxPolarAngle=Math.PI*.53;
  let halfHeight=2.49;
  function frame(width,height) {
    const aspect=width/height, half=Math.max(halfHeight,1.18/aspect);
    camera.left=-half*aspect;camera.right=half*aspect;camera.top=half;camera.bottom=-half;camera.updateProjectionMatrix();
  }
  function draw(){renderer.render(scene,camera);}
  function resize() {
    const w=stage.clientWidth,h=stage.clientHeight;
    frame(w,h);renderer.setSize(w,h,false);draw();
  }
  const views={
    portrait:{height:1.68,target:3.02,x:2.35,rise:.54},
    full:{height:2.49,target:2.23,x:.47,rise:.85},
    detail:{height:1.18,target:3.42,x:.53,rise:.22}
  };
  function pose(name) {
    const view=views[name];halfHeight=view.height;
    controls.target.set(0,view.target,0);
    camera.position.set(view.x,view.target+view.rise,12);
    camera.zoom=1;camera.lookAt(controls.target);controls.update();
    for(const id of Object.keys(views))document.getElementById(id).setAttribute("aria-pressed",String(name===id));
    resize();
  }
  function rotate(angle) {
    const offset=camera.position.clone().sub(controls.target).applyAxisAngle(new Vector3(0,1,0),angle);
    camera.position.copy(controls.target).add(offset);camera.lookAt(controls.target);controls.update();
  }
  controls.addEventListener("change",draw);
  canvas.addEventListener("keydown",event=>{
    if(!["ArrowLeft","ArrowRight","Home"].includes(event.key))return;
    event.preventDefault();
    if(event.key==="Home")pose("full");else rotate(event.key==="ArrowRight" ? .15 : -.15);
  });
  for(const id of Object.keys(views))document.getElementById(id).onclick=()=>pose(id);
  document.querySelector("#save").onclick=()=>{
    const ratio=renderer.getPixelRatio();
    try {
      renderer.setPixelRatio(1);renderer.setSize(1200,1500,false);frame(1200,1500);draw();
      const link=document.createElement("a");link.download="慧璟總監-Three.js.png";link.href=canvas.toDataURL("image/png");link.click();
    } finally {renderer.setPixelRatio(ratio);resize();}
  };
  stage.append(canvas);pose("portrait");stage.classList.add("ready");
  document.querySelector(".actions").hidden=false;
  status.textContent="拖曳可旋轉，滾輪或雙指可縮放";
  new ResizeObserver(resize).observe(stage);
  canvas.addEventListener("webglcontextlost",event=>{
    event.preventDefault();stage.classList.remove("ready");canvas.hidden=true;
    document.querySelector(".actions").hidden=true;status.textContent="目前顯示設計稿。重新整理可重開立體預覽。";
  });
}

try {
  openStudio();
} catch(error) {
  console.error(error);
  document.querySelector("#status").textContent="目前顯示角色設計稿。立體預覽需要支援 WebGL 2 的瀏覽器。";
}
