import { Vector3 } from "three";
import { insideOutline, distanceToEdge } from "./venue-tour.js?v=5";

// 以屋簷輪廓建立可連通的校園步行網格。室內展區從最近的戶外入口迎賓。
export function createChairmanWalk(size, roofs, landmarks, position) {
  const step = 3, columns = Math.floor(size.width/step), rows = Math.floor(size.depth/step);
  const nodes = new Array(rows*columns);
  const outlines = roofs.map(({outline})=>({
    outline, minX:Math.min(...outline.map(p=>p[0]))-1.6, maxX:Math.max(...outline.map(p=>p[0]))+1.6,
    minZ:Math.min(...outline.map(p=>p[1]))-1.6, maxZ:Math.max(...outline.map(p=>p[1]))+1.6
  }));
  for (let z=0;z<rows;z++) for (let x=0;x<columns;x++) {
    const point = new Vector3((x-(columns-1)/2)*step,position.y,(z-(rows-1)/2)*step);
    const blocked = outlines.some(b => point.x>=b.minX && point.x<=b.maxX && point.z>=b.minZ && point.z<=b.maxZ &&
      (insideOutline(point.x,point.z,b.outline) || distanceToEdge(point.x,point.z,b.outline)<1.6));
    if (!blocked) nodes[z*columns+x]={point,neighbors:[]};
  }
  function node(x,z) { return x>=0 && x<columns && z>=0 && z<rows ? nodes[z*columns+x] : null; }
  nodes.forEach((cell,index)=>{
    const x=index%columns,z=Math.floor(index/columns);
    for(let dz=-1;dz<=1;dz++) for(let dx=-1;dx<=1;dx++) {
      if (!dx && !dz) continue;
      const next=node(x+dx,z+dz);
      if (next && (!dx || !dz || (node(x+dx,z) && node(x,z+dz)))) cell.neighbors.push(next);
    }
  });
  function nearest(point, cells) {
    let best=null,distance=Infinity;
    for(const cell of cells) {
      const d=(cell.point.x-point.x)**2+(cell.point.z-point.z)**2;
      if(d<distance){distance=d;best=cell;}
    }
    return best;
  }
  let current=nearest(position,nodes.filter(Boolean)), route=[], stops=[], totalDistance=0;
  function routesFrom(start,target) {
    const parents=new Map([[start,null]]), queue=[start];
    for(let i=0;i<queue.length;i++) {
      const here=queue[i];if(here===target)break;
      for(const next of here.neighbors) if(!parents.has(next)){parents.set(next,here);queue.push(next);}
    }
    return parents;
  }
  const reachable=[...routesFrom(current,null).keys()];
  const pick=items=>items[Math.floor(Math.random()*items.length)];
  const heading=new Vector3(0,0,1);
  let lastStop=null;
  function plan(people) {
    if (!stops.length) {
      stops=[...landmarks.keys(),"campus","campus","people","people"];
      for(let i=stops.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[stops[i],stops[j]]=[stops[j],stops[i]];}
    }
    const stop=stops.pop();
    let end=pick(reachable);
    if (landmarks.has(stop)) {
      const center=landmarks.get(stop).model.position;
      const near=nearest(center,reachable), radius=Math.hypot(near.point.x-center.x,near.point.z-center.z)+6;
      end=pick(reachable.filter(({point})=>Math.hypot(point.x-center.x,point.z-center.z)<=radius));
    } else if(stop==="people" && people.length) end=nearest(pick(people).root.position,reachable);
    const parents=routesFrom(current,end);
    for(let n=end;n && n!==current;n=parents.get(n)) route.push(n);
    route.reverse();
    lastStop=stop;
  }
  function walk(delta,people) {
    if(!delta)return;
    if(!route.length)plan(people);
    let remaining=delta*6.5;
    while(remaining>0 && route.length) {
      const next=route[0], distance=position.distanceTo(next.point);
      if(distance>.001)heading.subVectors(next.point,position).normalize();
      const stride=Math.min(remaining,distance);
      position.addScaledVector(heading,stride);remaining-=stride;totalDistance+=stride;
      if(stride>=distance) {current=route.shift();position.copy(current.point);}
    }
  }
  return {walk,heading,get distance(){return totalDistance;},get destination(){return lastStop;}};
}
