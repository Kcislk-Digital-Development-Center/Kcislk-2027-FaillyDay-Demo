import * as THREE from 'three';

// 董事長造型以 +Z 為正面，笑眼與嘴角固定在同一臉型上。
export function createSmilingChairman() {
  const root=new THREE.Group(), head=new THREE.Group(), figure=new THREE.Group();
  root.name='董事長'; head.name='頭部'; root.add(figure,head);
  // 約兩頭身的公仔比例，保留衣領到下顎的距離。
  figure.scale.set(1.015,1,1);
  figure.rotation.x=.018;
  head.position.set(0,3.54,.075);
  const V=(x,y,z)=>new THREE.Vector3(x,y,z);
  const mat=(color,metalness=0,roughness=.60)=>new THREE.MeshStandardMaterial({color,metalness,roughness,side:THREE.DoubleSide});
  const skin=mat(0xe9a777,0,.57);

  const gold=mat(0xd7a54e,.42,.49), lightGold=mat(0xf3d599,.30,.44), darkGold=mat(0xa06d3e,.32,.51);
  const silk=mat(0x9e3237,.07,.62), red=mat(0xb7413f,.08,.56), wine=mat(0x622a34,.06,.60);
  const jade=mat(0x347f6d,.22,.32), boot=mat(0x352b30,.12,.48);
  const sphere=new THREE.SphereGeometry(1,24,16);
  function mesh(p,g,m){const o=new THREE.Mesh(g,m);o.castShadow=true;o.receiveShadow=true;p.add(o);return o;}
  function oval(p,m,x,y,z,rx,ry,rz){const o=mesh(p,sphere,m);o.position.set(x,y,z);o.scale.set(rx,ry,rz);return o;}
  function curve(p,m,coords,r=.014){const c=new THREE.CatmullRomCurve3(coords.map(a=>V(...a)));return mesh(p,new THREE.TubeGeometry(c,Math.max(12,coords.length*4),r,7,false),m);}
  function surface(p,m,cols,rows,point){
    const pos=[],uv=[],idx=[];
    for(let j=0;j<=rows;j++) for(let i=0;i<=cols;i++){
      const u=i/cols,v=j/rows;pos.push(...point(u,v));uv.push(u,v);
      if(i<cols&&j<rows){const a=j*(cols+1)+i,b=a+cols+1;idx.push(a,a+1,b,a+1,b+1,b);}
    }
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return mesh(p,g,m);
  }
  function ringProfile(p,m,rings){
    return surface(p,m,80,rings.length-1,(u,v)=>{
      const [y,rx,rz,cz=0]=rings[Math.round(v*(rings.length-1))],a=(u-.5)*Math.PI*2;
      return [rx*Math.sin(a),y,cz+rz*Math.cos(a)];
    });
  }
  function texture(w,h,draw){
    const c=document.createElement('canvas');c.width=w;c.height=h;
    draw(c.getContext('2d'));const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;
  }
  function stroke(c,color,width,path){c.beginPath();path();c.strokeStyle=color;c.lineWidth=width;c.lineJoin='round';c.lineCap='round';c.stroke();}
  function cloud(c,x,y,size,ink){
    c.save();c.translate(x,y);c.scale(size,size);
    stroke(c,ink,2.3,()=>{c.moveTo(-25,3);c.bezierCurveTo(-12,6,-12,-2,-8,-3);c.bezierCurveTo(-8,-14,8,-16,11,-6);
      c.bezierCurveTo(20,-8,26,0,19,5);c.bezierCurveTo(15,10,6,9,4,4);c.bezierCurveTo(0,-1,7,-6,9,-1);});
    stroke(c,ink,1.6,()=>{c.moveTo(-24,8);c.bezierCurveTo(-8,11,-6,2,-2,4);c.bezierCurveTo(2,12,12,13,18,10);});c.restore();
  }
  const robeTexture=texture(1024,1024,c=>{
    const g=c.createLinearGradient(0,0,0,1024);g.addColorStop(0,'#ae3738');g.addColorStop(.49,'#a33337');g.addColorStop(1,'#7e2633');c.fillStyle=g;c.fillRect(0,0,1024,1024);
    for(let y=0;y<1024;y+=48) for(let x=-48;x<=1024;x+=64){
      const a=x+(y%96?32:0);stroke(c,'#a93b40',1.65,()=>{c.moveTo(a,y-17);c.lineTo(a+25,y);c.lineTo(a,y+17);c.lineTo(a-25,y);c.closePath();});
    }
    // 前後襬各有一道團花與海水紋，背面旋轉時也能看到完整紋樣。
    for(const x of [0,512,1024]){
      c.save();c.translate(x,722);
      for(const r of [56,65])stroke(c,'#d6ac70',3,()=>c.arc(0,0,r,0,Math.PI*2));
      for(let i=0;i<8;i++){c.save();c.rotate(i*Math.PI/4);stroke(c,'#dcb77e',3,()=>{c.moveTo(0,-50);c.bezierCurveTo(27,-38,16,-20,0,-8);c.bezierCurveTo(-16,-20,-27,-38,0,-50);});c.restore();}
      c.fillStyle='#835032';c.beginPath();c.arc(0,0,18,0,Math.PI*2);c.fill();c.fillStyle='#f1cb74';c.beginPath();c.arc(0,0,16,0,Math.PI*2);c.fill();c.fillStyle='#963132';c.fillRect(-6,-6,12,12);c.restore();
    }
    for(let x=0;x<1024;x+=64){cloud(c,x+24,835+(x%128?14:0),.74,'#e4ac62');}
    c.fillStyle='#75222b';c.fillRect(0,890,1024,134);
    for(let row=0;row<3;row++)for(let x=-64;x<=1088;x+=64)for(const r of [16,22,28,32]){
      stroke(c,row===2?'#edc477':'#c09052',2,()=>c.arc(x+(row%2)*32,984-row*19,r,Math.PI,2*Math.PI));
    }
    for(const y of [888,895,994,1002]){c.fillStyle='#eac06e';c.fillRect(0,y,1024,y===895?3:6);}
    function neckline(points){for(const [color,w] of [['#81232c',31],['#f4c877',22],['#b73d36',13],['#e6ad5d',3]]){
      stroke(c,color,w,()=>{c.moveTo(...points[0]);c.bezierCurveTo(...points[1],...points[2],...points[3]);});}}
    neckline([[626,0],[604,50],[555,153],[505,195]]);
    neckline([[402,0],[425,77],[486,148],[574,232]]);
    neckline([[574,232],[593,264],[593,350],[625,443]]);
    for(const [x,y,s] of [[445,327,.88],[494,353,.57],[531,300,.67],[617,207,.7],[350,180,.77],[130,220,.88],[890,220,.88]])cloud(c,x,y,s,'#eab165');
  });
  const robe=mat(0xffffff,.08,.63);robe.map=robeTexture;
  const robeRings=[[.29,.62,.36],[.32,.68,.40],[.37,.70,.42],[.50,.68,.419],[.79,.63,.398],[1.08,.60,.38],[1.34,.56,.36],[1.48,.54,.35],[1.62,.55,.36],[1.86,.61,.40],[2.06,.67,.40],[2.18,.65,.36],[2.27,.51,.29],[2.36,.31,.245],[2.38,.23,.20]];
  // 衣襬外擺，摺線由腰帶以下才漸漸張開。
  const gown=ringProfile(figure,robe,robeRings);
  const vertices=gown.geometry.getAttribute('position');
  for(let k=0;k<vertices.count;k++){
    const x=vertices.getX(k),y=vertices.getY(k),z=vertices.getZ(k);
    const a=Math.atan2(x/.68,z/.41),amount=1-THREE.MathUtils.smoothstep(y,.36,1.46);
    const fold=amount*(.052+.035*Math.cos(9*a+.26)+.018*Math.sin(5*a));
    vertices.setXYZ(k,x*(1+fold),y+amount*.014*Math.cos(9*a+.26),z*(1+1.4*fold));
  }
  gown.geometry.computeVertexNormals();
  // 如意雲肩沿袍身垂落，以壓金邊勾出前胸與雙肩的輪廓。
  function collarPoint(theta,t,lift=0){
    const edge=2.095-.086*Math.cos(theta*4)-.103*Math.cos(theta)**8;
    const y=THREE.MathUtils.lerp(2.35,edge,t);
    const i=robeRings.findIndex(r=>r[0]>=y),lo=robeRings[i-1],hi=robeRings[i];
    const f=(y-lo[0])/(hi[0]-lo[0]), extra=.014+.018*Math.sin(t*Math.PI)+lift;
    return [(THREE.MathUtils.lerp(lo[1],hi[1],f)+extra)*Math.sin(theta),y+.008,
      (THREE.MathUtils.lerp(lo[2],hi[2],f)+extra)*Math.cos(theta)];
  }
  const brocade=mat(0x792f3b,.09,.65);
  for(const [low,high,ink] of [[0,.09,gold],[.09,.74,brocade],[.74,.80,darkGold],[.80,.87,wine],[.87,.96,lightGold],[.96,1,darkGold]]){
    surface(figure,ink,80,5,(u,v)=>collarPoint((u-.5)*Math.PI*2,low+(high-low)*v));
  }
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6,[x,y,z]=collarPoint(a,.59,.012);
    const seed=oval(figure,gold,x,y,z,.021,.018,.009);seed.rotation.y=a;
  }
  const knotY=1.879;
  curve(figure,lightGold,[[-.118,knotY,.406],[-.069,knotY+.041,.416],[0,knotY+.009,.429],[.072,knotY+.042,.416],[.118,knotY,.406]],.015);
  oval(figure,gold,0,knotY,.432,.035,.030,.017);

  for(const sign of [-1,1]){
    const foot=new THREE.Group();
    foot.position.set(sign*.27,0,sign*.046);foot.rotation.y=sign*.06;figure.add(foot);
    oval(foot,wine,0,.31,.02,.20,.26,.21);
    oval(foot,darkGold,0,.096,.14,.246,.078,.34);
    oval(foot,boot,0,.166,.14,.243,.135,.34);
    curve(foot,gold,[[sign*.14,.19,.35],[sign*.05,.22,.41],[-sign*.025,.24,.42]],.012);
  }
  const neck=mat(0xcc8c66,0,.74);
  ringProfile(figure,neck,[[2.27,.185,.168,.045],[2.36,.190,.170,.057],
    [2.51,.207,.182,.083],[2.69,.232,.207,.11],[2.82,.232,.209,.13]]);
  ringProfile(figure,wine,[[2.28,.333,.257],[2.37,.292,.229],[2.41,.254,.214]]);
  ringProfile(figure,gold,[[2.395,.263,.220],[2.414,.255,.216]]);
  ringProfile(figure,wine,[[1.36,.564,.373],[1.40,.577,.382],[1.54,.566,.374],[1.57,.553,.368]]);
  for(const y of [1.39,1.535])ringProfile(figure,gold,[[y,.575,.382],[y+.022,.575,.382]]);
  for(let i=0;i<11;i++){const a=i*Math.PI*2/11;const o=oval(figure,gold,.568*Math.sin(a),1.472,.38*Math.cos(a),.064,.064,.023);o.rotation.y=a;}
  oval(figure,darkGold,0,1.47,.393,.183,.145,.052);oval(figure,lightGold,0,1.47,.422,.156,.12,.046);oval(figure,jade,0,1.47,.456,.086,.074,.036);
  // 玉扣旁的盤長結與流蘇垂在袍面，讓正面和側面都看得出年節服飾。
  const cord=mat(0xf1be5c,.36,.47), thread=mat(0xe9ae47,.25,.58);
  curve(figure,cord,[[.17,1.47,.38],[.29,1.41,.37],[.43,1.43,.32],[.49,1.48,.25]],.020);
  for(const [x,y,z,len] of [[.37,1.39,.346,.22],[.46,1.40,.294,.16]]){
    curve(figure,cord,[[x,y,z],[x+.018,y-.08,z+.026],[x+.014,y-.115,z+.046]],.012);
    oval(figure,jade,x+.014,y-.122,z+.047,.034,.043,.026);
    for(let i=-3;i<=3;i++){const tip=x+.015+i*.012;curve(figure,thread,[[x+.014+i*.004,y-.151,z+.047],[tip,y-.19,z+.061],[tip+.009,y-.16-len+(i%2)*.008,z+.084]],.009);}
  }
  function sleeve(parent,path){
    const c=new THREE.CatmullRomCurve3(path.map(v=>V(...v))), end=c.getPoint(1), tan=c.getTangent(1), up=V(0,1,0);
    function point(u,t,extra=0){
      const center=c.getPoint(t),dir=c.getTangent(t),across=V(0,0,0).crossVectors(dir,up).normalize(),vertical=V(0,0,0).crossVectors(dir,across).normalize();
      const a=(u-.5)*Math.PI*2, radius=.216+.052*t+.020*Math.sin(t*Math.PI)+extra;
      return center.addScaledVector(across,Math.cos(a)*radius).addScaledVector(vertical,Math.sin(a)*radius).toArray();
    }
    surface(parent,silk,48,24,(u,v)=>point(u,v));
    for(const [start,finish,color] of [[.76,.81,darkGold],[.81,.94,red],[.94,1,lightGold]])surface(parent,color,48,3,(u,v)=>point(u,start+(finish-start)*v,.006));
    const cuff=oval(parent,wine,...end.toArray(),.255,.251,.027);cuff.quaternion.setFromUnitVectors(V(0,0,1),tan);
  }
  // 雙袖先往下垂，再往前收。右手扶住封套，左手從底端承托。
  sleeve(figure,[[-.49,2.065,0],[-.68,1.87,.12],[-.64,1.65,.36],[-.405,1.68,.654]]);
  sleeve(figure,[[ .49,2.065,0],[ .69,1.85,.11],[ .62,1.59,.37],[ .375,1.595,.649]]);
  const rightWrist=oval(figure,skin,-.345,1.72,.739,.121,.093,.156);
  rightWrist.rotation.y=.43;
  const leftWrist=oval(figure,skin,.292,1.605,.74,.112,.089,.167);
  leftWrist.rotation.y=-.64;
  const envelope=new THREE.Group();
  envelope.name='紅包';figure.add(envelope);
  envelope.position.set(-.012,1.984,.902);
  envelope.rotation.set(-.122,-.045,-.059);
  envelope.scale.setScalar(1.25);
  const packetBody=new THREE.Group();envelope.add(packetBody);
  const packet=mat(0xbf201f,.10,.55);
  const outline=new THREE.Shape();outline.moveTo(-.21,-.31);outline.lineTo(.21,-.31);outline.quadraticCurveTo(.235,-.31,.235,-.278);outline.lineTo(.235,.294);outline.quadraticCurveTo(.235,.32,.207,.32);outline.lineTo(-.207,.32);outline.quadraticCurveTo(-.235,.32,-.235,.294);outline.lineTo(-.235,-.282);outline.quadraticCurveTo(-.235,-.31,-.21,-.31);
  mesh(packetBody,new THREE.ExtrudeGeometry(outline,{depth:.039,bevelEnabled:true,bevelThickness:.006,bevelSize:.006,bevelSegments:2}),packet);
  const print=texture(384,528,c=>{
    c.clearRect(0,0,384,528);
    c.strokeStyle='#f3c96b';c.lineWidth=3;c.strokeRect(16,16,352,496);c.lineWidth=1;c.strokeRect(23,23,338,482);
    for(const [x,y,sx,sy] of [[25,26,1,1],[359,26,-1,1],[25,502,1,-1],[359,502,-1,-1]]){c.save();c.translate(x,y);c.scale(sx,sy);stroke(c,'#f7cf7e',5,()=>{c.moveTo(0,37);c.lineTo(0,0);c.lineTo(35,0);c.lineTo(35,12);c.lineTo(12,12);c.lineTo(12,34);c.lineTo(25,34);});c.restore();}
    c.save();c.translate(192,257);c.rotate(Math.PI/4);c.strokeStyle='#f3c96b';c.lineWidth=3;c.strokeRect(-94,-94,188,188);c.restore();
    c.textAlign='center';c.textBaseline='middle';c.fillStyle='#ffe097';c.font='bold 174px "Microsoft JhengHei","PingFang TC",serif';c.fillText('福',192,259);
    cloud(c,192,77,1.2,'#f4c76e');cloud(c,192,443,1.0,'#f4c76e');
  });
  const decal=new THREE.MeshBasicMaterial({map:print,transparent:true,depthWrite:false});
  const letter=mesh(packetBody,new THREE.PlaneGeometry(.467,.627),decal);letter.position.set(0,.005,.048);letter.castShadow=false;
  curve(packetBody,darkGold,[[-.215,.23,-.009],[0,.087,-.010],[.215,.23,-.009]],.005);
  // 指腹貼著紙邊，福字留在兩手之間。傳出的紅包只複製封套。
  const grip=oval(envelope,skin,-.245,-.174,-.037,.091,.128,.082);
  grip.rotation.z=-.15;
  for(let i=0;i<3;i++){
    const finger=oval(envelope,skin,-.225-i*.002,-.215+i*.055,.023,.044,.034,.046);
    finger.rotation.z=-.22;
  }
  oval(envelope,skin,-.168,-.161,.066,.090,.043,.045).rotation.z=.50;
  oval(envelope,skin,.160,-.312,-.015,.153,.067,.076).rotation.z=.17;
  for(let i=0;i<4;i++){
    const tip=oval(envelope,skin,.007+i*.049,-.316+i*.005,.029,.044,.034,.047);
    tip.rotation.z=.16;
  }
  oval(envelope,skin,.217,-.250,.057,.061,.038,.040).rotation.z=.82;
  // 正面輪廓採用參考公仔的比例。各列記錄由頭頂至下顎的高度與左右邊界，
  // 與臉部展開圖共用座標，轉身後仍有完整的頭骨、髮束與鼻樑。
  const silhouette=[
    [12,211,211],[13,204,222],[16,185,243],[22,160,259],[31,135,273],
    [44,108,288],[56,85,300],[63,72,323],[80,53,349],[100,37,371],
    [124,25,392],[154,16,410],[187,12,421],[217,12,425],[246,16,421],
    [271,23,413],[289,30,404],[302,37,398],[321,46,390],[339,56,383],
    [359,68,373],[377,81,360],[395,97,346],[414,107,335],[434,125,319],
    [451,144,302],[465,164,281],[476,185,258],[482,203,241],[484,219,223],
    [484.3,221,221]
  ];
  // 座標由正面及斜側參考圖對齊。每列依序為高度、耳前轉折、前臉與後腦深度。
  // 耳下至下巴的截面逐漸往前，讓笑頰和頦部在側面也有飽滿的弧線。
  const jawDepth=[
    [181,0.254,0.69,-1.016],[207,0.157,0.725,-0.98],[234,0.076,0.741,-0.865],[260,0.008,0.752,-0.82],
    [283,0.029,0.755,-0.791],[304,0.168,0.763,-0.745],[324,0.269,0.772,-0.718],[343,0.324,0.784,-0.65],
    [360,0.358,0.788,-0.615],[378,0.419,0.816,-0.571],[393,0.47,0.867,-0.462],[408,0.489,0.891,-0.356],
    [422,0.525,0.891,-0.275],[436,0.555,0.893,-0.095],[449,0.575,0.897,0.094],[461,0.685,0.883,0.3],
    [472,0.795,0.862,0.495],[479,0.825,0.844,0.63],[484.3,0.804,0.804,0.804]
  ];
  const pixelScale=211, centerX=221, centerY=254, crown=12, chin=484.3;
  const temples=[[0,93],[.36,100],[.57,124],[.73,173],[.86,242],[1,318],[1.09,328],
    [1.24,302],[1.47,306],[1.64,340],[1.81,383],[1.94,410],[2.36,427],[2.78,424],[Math.PI,415]];
  head.scale.set(1.035,1.025,1.015);
  head.rotation.set(.022,.008,-.013);

  // 用相鄰截面的同向切線平順連接顎線與鬢角，轉到側面時不會出現折痕。
  function makeContour(points) {
    const slopes=points.slice(1).map((point,i)=>point.slice(1).map((value,k)=>
      (value-points[i][k+1])/(point[0]-points[i][0])));
    const tangents=points.map((_,i)=>{
      if(i===0) return slopes[0];
      if(i===points.length-1) return slopes[i-1];
      return slopes[i].map((next,k)=>{
        const prev=slopes[i-1][k];
        return prev*next<=0 ? 0 : 2*prev*next/(prev+next);
      });
    });
    return height=>{
      let i=1;
      while(i<points.length-1 && points[i][0]<height) i++;
      const low=points[i-1], high=points[i], span=high[0]-low[0];
      const t=THREE.MathUtils.clamp((height-low[0])/span,0,1), blend=t*t*(3-2*t);
      return low.slice(1).map((value,k)=>THREE.MathUtils.lerp(value,high[k+1],blend)
        +span*t*(1-t)*((1-t)*tangents[i-1][k]-t*tangents[i][k]));
    };
  }
  const skullOutline=makeContour(silhouette), profileDepth=makeContour(jawDepth), hairline=makeContour(temples);
  function ovalRelief(x,y,cx,cy,rx,ry) {
    return Math.exp(-(((x-cx)/rx)**2+((y-cy)/ry)**2));
  }
  function expression(px,py) {
    const x=px-223, ax=Math.abs(x);
    const at=(cx,cy,rx,ry)=>ovalRelief(ax,py,cx,cy,rx,ry);
    const cheek=.135*at(87,338,49,39)+.036*at(90,375,52,54);
    const brow=.052*at(66,245,32,15)-.044*at(63,272,39,18);
    const lid=.045*at(64,285,28,10)+.032*at(68,307,30,13);
    const bridge=.128*at(0,311,17,52);
    const nose=.192*at(0,349,26,24)+.081*at(26,355,13,15)
      -.023*at(21,369,7,5)+.021*at(0,369,9,8);
    const smileFold=41+28*THREE.MathUtils.smoothstep(py,351,409);
    const dimple=-.034*at(smileFold,386,5.5,29)+.027*at(smileFold+12,386,14,32);
    const t=THREE.MathUtils.clamp(x/57,-1,1), opening=1-t*t;
    const top=398-6*t*t, bottom=top+34*opening**.67;
    const mouth=opening*(-.044*Math.exp(-(((py-(top+bottom)/2)/12)**2))
      +.027*Math.exp(-(((py-top+2)/6)**2))+.024*Math.exp(-(((py-bottom-2)/6)**2)));
    return cheek+brow+lid+bridge+nose+dimple+mouth+.068*at(0,450,47,21);
  }
  const portrait=mat(0xffffff,0,.72);
  // 已上色的公仔保留柔和的底光，校園光線仍會在鼻頭、雙頰與髮束上轉動。
  portrait.color.setScalar(.33);
  portrait.emissive.setHex(0xffffff);portrait.emissiveIntensity=.65;portrait.toneMapped=false;
  function headPoint(u,v){
    const longitude=(u-.5)*Math.PI*2, a=longitude-.36*Math.sin(longitude);
    const sin=Math.sin(a), cos=Math.cos(a), py=THREE.MathUtils.lerp(chin,crown,v);
    const [left,right]=skullOutline(py);
    const middle=(left+right)/2;
    const px=middle+(right-left)*sin/2;
    const cheekWidth=1+.020*Math.exp(-(((py-290)/48)**2))+.073*Math.exp(-(((py-393)/68)**2))+.047*Math.exp(-(((py-450)/31)**2));
    const x=(middle-centerX+(px-middle)*cheekWidth)/pixelScale, y=(centerY-py)/pixelScale;
    const round=Math.sqrt(Math.max(0,1-(2*v-1)**2));
    const forehead=THREE.MathUtils.smoothstep(py,41,142)*(1-THREE.MathUtils.smoothstep(py,180,365));
    const skullDepth=round*(.835+.035*forehead), centerZ=.007-.052*(2*v-1);
    const hairEnd=hairline(Math.abs(a))[0]+3*sin;
    const hairCoverage=1-THREE.MathUtils.smoothstep(py,hairEnd-2,hairEnd+2);
    // 從額前分線往後梳的寬髮束。後腦使用同一套髮流，繞到背面仍可見起伏。
    const comb=(py-40-62*Math.sin(Math.abs(a)*.77)+15*Math.sin(2*a))/61;
    const ridge=(.5+.5*Math.cos(2*Math.PI*comb))**.8;
    const hairLift=hairCoverage*round*(ridge-.48)*(.017+.024*(1-Math.max(0,cos)));
    const [pivot,front,rear]=profileDepth(py);
    const curve=1-.39*Math.exp(-(((py-362)/104)**2));
    const arc=Math.abs(cos)*((cos*cos+.016)/1.016)**((curve-1)/2);
    const jaw=pivot+(cos>=0?front-pivot:rear-pivot)*arc;
    const contour=THREE.MathUtils.lerp(centerZ+skullDepth*cos,jaw,THREE.MathUtils.smoothstep(py,180,306));
    const depth=contour+expression(px,py)*Math.max(0,cos)**1.55;
    // 耳廓嵌入頭骨外側的淺窩，鬢髮順勢收在耳後。
    const earSeat=.177*ovalRelief(Math.abs(a),py,1.64,340,.55,53);
    return [x+sin*(hairLift*(1-Math.abs(sin)**4)-earSeat),y,depth+cos*hairLift];
  }
  const sculpt=surface(head,portrait,172,144,headPoint);
  sculpt.name='笑眼與梳髮';sculpt.castShadow=false;sculpt.receiveShadow=false;
  // 鼻頭下方往內收，鼻翼和鼻樑使用頭部相同的展開座標，轉向時可以看到鼻尖的圓度。
  const noseContour=makeContour([[305,8,-.014],[321,13,-.002],[335,22,.030],[346,32,.074],
    [352,39,.089],[358,42,.076],[364,35,.048],[369,24,.011],[374,8,-.022]]);
  const noseUv=[];
  const nose=surface(head,portrait,64,36,(u,v)=>{
    const py=THREE.MathUtils.lerp(374,305,v),[width,lift]=noseContour(py);
    const a=(u-.5)*Math.PI*2, px=224+width*Math.sin(a);
    const [left,right]=skullOutline(py);
    const azimuth=Math.asin((2*px-left-right)/(right-left));
    let longitude=azimuth;
    for(let i=0;i<4;i++) longitude-=(longitude-.36*Math.sin(longitude)-azimuth)/(1-.36*Math.cos(longitude));
    const texU=.5+longitude/(2*Math.PI),texV=(chin-py)/(chin-crown);
    noseUv.push(texU,texV);
    const point=headPoint(texU,texV);
    point[2]+=-.022+(lift+.022)*Math.cos(a);
    return point;
  });
  nose.geometry.setAttribute('uv',new THREE.Float32BufferAttribute(noseUv,2));
  nose.castShadow=false;nose.receiveShadow=false;
  // 耳前貼著笑頰，耳後向外翻。輪廓的三欄來自正面橫縱座標及斜側橫座標。
  const earOutline=[
    [83,328,158],[78,305,146],[68,288,128],[54,283,108],[40,294,87],
    [32,314,75],[33,338,74],[43,362,83],[56,378,98],[72,389,117],
    [86,390,138],[96,377,157],[101,353,163]
  ];
  const yaw=THREE.MathUtils.degToRad(34);
  const rim=new THREE.CatmullRomCurve3(earOutline.map(([px,py,sideX])=>{
    const x=(px-centerX)/pixelScale;
    return V(x,(centerY-py)/pixelScale,((sideX-229)/209-x*Math.cos(yaw))/Math.sin(yaw));
  }),true);
  const earCenter=V(-.753,-.399,.210);
  const earMap=texture(96,112,c=>{
    const skin=c.createLinearGradient(0,0,65,112);
    skin.addColorStop(0,'#f4bc8b');skin.addColorStop(.52,'#e9aa79');skin.addColorStop(1,'#e4a271');
    c.fillStyle=skin;c.fillRect(0,0,96,112);
    const shade=c.createRadialGradient(63,49,1,63,49,37);
    shade.addColorStop(0,'rgba(192,124,80,.32)');shade.addColorStop(1,'rgba(208,139,88,0)');
    c.fillStyle=shade;c.fillRect(0,0,96,112);
  });
  const earMaterial=mat(0xffffff,0,.78);
  earMaterial.map=earMap;earMaterial.color.setScalar(.19);
  earMaterial.emissiveMap=earMap;earMaterial.emissive.setHex(0xffffff);
  earMaterial.emissiveIntensity=.80;earMaterial.toneMapped=false;
  const earNormal=V(-.79,0,.61);
  for(const side of [-1,1]) {
    const earUv=[];
    const ear=surface(head,earMaterial,52,28,(u,v)=>{
      const edge=rim.getPoint(u),lat=(v-.5)*Math.PI, radial=Math.cos(lat), cap=Math.sin(lat);
      const delta=edge.sub(earCenter),axial=delta.dot(earNormal);
      const point=earCenter.clone().addScaledVector(delta,radial)
        .addScaledVector(earNormal,axial*(radial*radial-radial));
      const bowl=ovalRelief(point.y,point.z,-.34,.19,.14,.11)*Math.max(0,cap);
      const lift=cap*(cap>0?.132:.078)-.053*bowl;
      point.x-=lift*.79;point.z+=lift*.61;
      const projectedX=229+209*(point.x*Math.cos(yaw)+point.z*Math.sin(yaw));
      earUv.push(THREE.MathUtils.clamp((projectedX-67)/102,0,1),
        THREE.MathUtils.clamp((point.y+.66)/.56,0,1));
      return [side*(.024-point.x),point.y,point.z+.038];
    });
    ear.geometry.setAttribute('uv',new THREE.Float32BufferAttribute(earUv,2));
    ear.castShadow=false;ear.receiveShadow=false;
  }

  // 標準材質隨校園光源受光，皮膚和髮絲的細紋由同一顆立體頭部承載。
  const loader=new THREE.TextureLoader();
  function applyTexture(url,slot,colorSpace) {
    return new Promise(resolve=>{
      const map=loader.load(url,()=>resolve(true),undefined,()=>{
        portrait[slot]=null;
        if(slot==='map') {portrait.emissive.setHex(0x000000);portrait.emissiveMap=null;portrait.color.setHex(0xebad82);}
        portrait.needsUpdate=true;resolve(false);
      });
      map.colorSpace=colorSpace;map.anisotropy=4;portrait[slot]=map;
      if(slot==='map') portrait.emissiveMap=map;
    });
  }
  portrait.bumpScale=.014;
  const ready=Promise.all([
    applyTexture(new URL('./chairman-portrait.webp',import.meta.url).href,'map',THREE.SRGBColorSpace),
    applyTexture(new URL('./chairman-carving.webp',import.meta.url).href,'bumpMap',THREE.NoColorSpace)
  ]);
  return {root,head,envelope,packetBody,ready};
}
