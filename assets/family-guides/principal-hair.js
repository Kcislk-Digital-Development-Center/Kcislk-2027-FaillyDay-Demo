import { BufferGeometry, CatmullRomCurve3, Color, DataTexture, DoubleSide, Float32BufferAttribute, LinearFilter,
  LinearMipmapLinearFilter, MathUtils, Mesh, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, Vector3 } from "three";
import { principalScalpSection } from "./principal-face.js?v=3";

// 從正面看，角度 0 是額頭。以每一側的髮際高度決定耳朵、鬢角與後頸露出的範圍。
const bobLine = [[-3.15,2.53],[-2.35,2.50],[-1.65,2.43],[-1.29,2.20],[-1,1.72],[-.76,1.30],[-.54,.97],
  [-.38,.89],[-.14,1.03],[.16,1.12],[.48,1.18],[.77,1.26],[1.04,1.36],[1.38,1.45],
  [1.67,1.58],[1.93,2.14],[2.20,2.52],[3.15,2.53]];
const shortLine = [[-3.15,1.93],[-2.37,1.87],[-1.76,1.74],[-1.36,1.60],[-1.04,1.28],[-.74,1.13],
  [-.31,1.04],[.12,.93],[.39,.92],[.73,1.06],[1.01,1.23],[1.36,1.55],[1.70,1.69],[2.31,1.86],[3.15,1.93]];

function rimAngle(stops,theta) {
  const i=stops.findIndex(([angle])=>angle>theta);
  if (i<1) return stops[0][1];
  const [a,y]=stops[i-1], [b,z]=stops[i];
  return MathUtils.lerp(y,z,MathUtils.smoothstep(theta,a,b));
}

function surface(vertices,indices,colors) {
  const geometry=new BufferGeometry();
  geometry.setAttribute("position",new Float32BufferAttribute(vertices,3));
  if(colors) geometry.setAttribute("color",new Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function strandTexture(bob) {
  const w=512,h=128,pixels=new Uint8Array(w*h*4);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const a=i/w*Math.PI*2,t=j/(h-1);
    const comb=a+(bob ? .42 : -.36)*Math.sin(t*1.9)+.055*Math.sin(3*a+2.2*t);
    const light=.44+.23*Math.cos(27*comb)+.18*Math.sin(78*comb+.7*Math.cos(4*a))
      +.15*Math.pow(.5+.5*Math.cos(166*comb+.8*Math.sin(9*a+t)),4);
    const value=220+Math.round(34*light), k=(j*w+i)*4;
    pixels[k]=pixels[k+1]=pixels[k+2]=value;pixels[k+3]=255;
  }
  const map=new DataTexture(pixels,w,h);
  map.colorSpace=SRGBColorSpace;map.wrapS=RepeatWrapping;map.magFilter=LinearFilter;
  map.minFilter=LinearMipmapLinearFilter;map.generateMipmaps=true;map.needsUpdate=true;
  return map;
}

// 短髮的後頸漸短，鮑伯的髮尾向內彎。髮束與外殼共用取樣點，旋轉時仍貼在一起。
function hairPoint(bob,theta,phi,rim,lining=0) {
  const s=Math.sin(phi), c=Math.cos(phi), sn=Math.sin(theta), cs=Math.cos(theta);
  const x=(bob ? 1.065 : 1.06)*s*sn, z=(bob ? .97 : .94)*s*cs-.035;
  const lift=bob ? .045 : .095*(1-.3*x);
  const y=3.07+(bob ? 1.15 : 1.10)*c+lift*Math.max(0,c);
  const sides=1-MathUtils.smoothstep(cs,.20,.76);
  const fit=bob ? .50*sides*MathUtils.smoothstep(phi/rim,.82,1) :
    sides*MathUtils.smoothstep(phi,.94,1.75);
  const p=new Vector3(x,y,z);
  if(fit>0 || lining>0){
    const [rx,rz,center]=principalScalpSection(bob,y);
    p.x=MathUtils.lerp(p.x,(rx+.024)*sn,fit);
    p.z=MathUtils.lerp(p.z,center+(rz+.024)*cs,fit);
    p.x=MathUtils.lerp(p.x,(rx-.018)*sn,lining);
    p.z=MathUtils.lerp(p.z,center+(rz-.018)*cs,lining);
    p.y+=.017*lining;
  }
  return p;
}

function hairCap(bob) {
  const vertices=[], indices=[], colors=[], uv=[];
  const columns=bob ? 116 : 104,rows=bob ? 34 : 30, crown=new Color(bob ? 0x312528 : 0x343538);
  const temple=new Color(bob ? 0x684c3e : 0xa2a4a4), shade=new Color();
  for(let j=0;j<=rows+2;j++)for(let i=0;i<=columns;i++){
    const theta=Math.PI*(2*i/columns-1);
    const rim=rimAngle(bob?bobLine:shortLine,theta);
    const phi=.004+rim*Math.min(j/rows,1),side=Math.abs(Math.sin(theta));
    const p=hairPoint(bob,theta,phi,rim,Math.max(0,j-rows)/2);
    vertices.push(p.x,p.y,p.z);
    const part=theta-(bob ? .60 : -.52)*Math.sin(phi);
    const blend=bob ? .25+.19*side : .05+.90*MathUtils.smoothstep(side,.54,.96)*MathUtils.smoothstep(phi,.60,1.46);
    const grain=.044*Math.cos(24*part+.58*Math.cos(8*theta))+.026*Math.cos(53*part+phi*2);
    shade.copy(crown).lerp(temple,MathUtils.clamp(blend+grain,0,1));
    colors.push(shade.r,shade.g,shade.b);
    uv.push(i/columns,Math.min(1,j/rows));
    if(j<rows+2&&i<columns){const a=j*(columns+1)+i,b=a+columns+1;indices.push(a,b,a+1,a+1,b,b+1);}
  }
  const shell=surface(vertices,indices,colors);
  shell.setAttribute("uv",new Float32BufferAttribute(uv,2));
  return new Mesh(shell,new MeshStandardMaterial({map:strandTexture(bob),vertexColors:true,roughness:bob ? .51 : .59,side:DoubleSide}));
}

// 扁平的髮束沿頭型收尖；側面與俯視仍有髮量，分線也不會跟著鏡頭翻轉。
function lock(points,width,depth,material,bob) {
  const curve=new CatmullRomCurve3(points.map(p=>new Vector3(...p)));
  const vertices=[],indices=[],steps=18, sides=8;
  const center=new Vector3(),dir=new Vector3(),normal=new Vector3(),across=new Vector3(),v=new Vector3();
  for(let j=0;j<=steps;j++){
    const t=j/steps;
    curve.getPoint(t,center);curve.getTangent(t,dir);
    // 髮束順著頭皮貼合，側面觀察時髮根、髮尾都收回底層髮型。
    const rx=bob ? 1.065 : 1.06, rz=bob ? .97 : .94;
    const ry=(bob ? 1.15 : 1.10)+(center.y>3.07 ? (bob ? .045 : .095*(1-.3*center.x)) : 0);
    normal.set(center.x/rx,(center.y-3.07)/ry,(center.z+.035)/rz).normalize();
    const theta=Math.atan2(normal.x,normal.z), phi=Math.acos(MathUtils.clamp(normal.y,-1,1));
    center.copy(hairPoint(bob,theta,phi,rimAngle(bob?bobLine:shortLine,theta))).addScaledVector(normal,-.006+.012*Math.sin(t*Math.PI));
    normal.set(center.x,(center.y-3.07)*.85,center.z+.035).normalize();
    across.crossVectors(dir,normal).normalize();
    normal.crossVectors(across,dir).normalize();
    const taper=.025+.975*Math.pow(Math.sin(t*Math.PI),.63);
    for(let i=0;i<=sides;i++){
      const a=i/sides*Math.PI*2;
      v.copy(center).addScaledVector(across,Math.cos(a)*width*taper).addScaledVector(normal,Math.sin(a)*depth*taper);
      vertices.push(v.x,v.y,v.z);
      if(j<steps&&i<sides){const n=j*(sides+1)+i,m=n+sides+1;indices.push(n,n+1,m,n+1,m+1,m);}
    }
  }
  return new Mesh(surface(vertices,indices),material);
}

export function addPrincipalHair(head,elementary) {
  head.add(hairCap(elementary));
  const finishes=new Map();
  function sweep(points,w,d,tint) {
    if(!finishes.has(tint)) finishes.set(tint,new MeshStandardMaterial({color:tint,roughness:.58,side:DoubleSide}));
    head.add(lock(points,w,d,finishes.get(tint),elementary));
  }

  if(elementary) {
    // 思玎校長：從畫面左側分線，瀏海順著右眉外側往耳後收；另一側保留及下顎的短鮑伯。
    sweep([[-.44,4.14,.22],[-.31,4.05,.55],[-.02,3.84,.80],[.38,3.64,.85],[.70,3.46,.70]],.15,.024,0x423230);
    sweep([[-.42,4.18,.14],[-.1,4.12,.49],[.36,3.93,.71],[.72,3.65,.68],[.94,3.34,.48]],.14,.029,0x493733);
    sweep([[-.45,4.15,.21],[-.67,3.97,.46],[-.90,3.62,.59],[-1.04,3.12,.39],[-.88,2.44,.26]],.125,.032,0x42322f);
    sweep([[-.27,4.16,.26],[.05,4.05,.57],[.48,3.80,.77],[.82,3.54,.62]],.046,.023,0x634c43);
    sweep([[-.45,4.16,.20],[-.49,4.11,.32],[-.52,4.02,.48]],.017,.010,0x765b50);
    sweep([[-.42,4.13,.32],[-.27,4.01,.69],[.04,3.80,.85],[.29,3.68,.83],[.52,3.61,.77]],.057,.019,0x483530);
    sweep([[-.49,4.13,.20],[-.74,3.91,.54],[-.95,3.52,.53],[-1.0,3.04,.36],[-.91,2.54,.23]],.053,.025,0x554036);
    sweep([[-.59,4.10,.10],[-.86,3.76,.38],[-1.01,3.38,.33],[-1.02,2.98,.22],[-.90,2.49,.12]],.033,.017,0x4d3934);
    sweep([[.28,4.09,.40],[.70,3.82,.55],[.93,3.53,.40],[1.015,3.27,.20],[1.00,3.11,-.12]],.049,.020,0x564035);
    for (const [shift,tint] of [[-.085,0x53413a],[.070,0x60493f],[.135,0x493833]]) {
      sweep([[-.46,4.15,.18],[-.22+shift,4.05,.56],[.15+shift,3.87,.77],[.55+shift,3.63,.75],[.89,3.41,.56]],
        .013,.009,tint);
    }
  } else {
    // 智源校長：前額留高，頭頂往後梳起，從炭灰髮根逐漸過渡到兩側銀灰鬢髮。
    sweep([[.26,3.91,.58],[.20,4.13,.50],[-.12,4.29,.31],[-.51,4.19,.04],[-.80,3.91,-.19]],.15,.035,0x3c4043);
    sweep([[.15,3.84,.67],[-.08,4.08,.60],[-.37,4.23,.37],[-.70,4.09,.12],[-.89,3.88,-.14]],.117,.033,0x383c40);
    sweep([[.35,3.91,.54],[.50,4.11,.43],[.69,4.10,.19],[.86,3.94,-.17]],.125,.036,0x454d55);
    sweep([[-.12,3.87,.67],[-.38,4.02,.59],[-.63,4.06,.40],[-.85,3.86,.17]],.058,.032,0x51585d);
    sweep([[.18,4.10,.51],[-.10,4.25,.38],[-.41,4.24,.18],[-.61,4.13,.02]],.026,.018,0x62676d);
    sweep([[.29,3.78,.68],[.24,3.98,.62],[-.09,4.14,.51],[-.40,4.18,.28],[-.76,4.02,-.02]],.075,.03,0x41454a);
    sweep([[.26,3.84,.62],[.46,3.98,.49],[.73,3.99,.29],[.93,3.78,.04]],.047,.028,0x53565a);
    for(let i=0;i<7;i++){
      const t=i/6;
      sweep([[.22-.19*t,3.81+.17*t,.70],[.03-.39*t,3.95+.14*t,.65],
        [-.27-.40*t,4.05+.06*t,.55],[-.60-.23*t,4.03-.12*t,.31],[-.78-.12*t,3.90-.12*t,.04]],
        .010+.004*(i%2),.008,i%3===0 ? 0x626568 : 0x484c4f);
    }
    for(const side of [-1,1]) {
      for(let i=0;i<4;i++) {
        const z=.38-i*.145;
        sweep([[side*.87,3.74,z],[side*.98,3.54,z+.01],[side*1.024,3.33,z-.04],[side*1.01,3.16,z-.12]],
          .020,.014,i%2?0x828689:0xa8aaaa);
      }
    }
  }
}
