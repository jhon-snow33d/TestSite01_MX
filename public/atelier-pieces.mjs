import * as T from './vendor/three.module.js';
import {horseData} from './knight-mesh.mjs';

const dim={k:1.50,q:1.42,b:1.25,n:1,r:.95,p:.82},rad={k:.408,q:.392,b:.353,n:.359,r:.361,p:.298};
const cache=new Map();
const V=(r,h)=>new T.Vector2(r,h), tau=Math.PI*2;

// The entire plinth and stem are one continuously turned solid, with real ring profiles.
function turned(points, segments, curveDetail=4){
 const p=points.map(([x,y])=>new T.Vector3(x,y,0));
 let spline=new T.CatmullRomCurve3(p,false,'centripetal');
 const samples=spline.getPoints((points.length-1)*curveDetail).map(v=>V(Math.max(0,v.x),v.y));
 return new T.LatheGeometry(samples,segments);
}
function centered(geom,x,y,z){geom.translate(x,y,z);return geom}
const base=(r)=>[[0,.016],[.93*r,.016],[.99*r,.036],[1*r,.066],[1*r,.105],[.979*r,.13],[.924*r,.143],[.927*r,.157],[.986*r,.174],[.999*r,.216],[.984*r,.248],[.946*r,.276],[.836*r,.307],[.765*r,.361],[.73*r,.409],[.715*r,.45]];
const stem=(r,h,end=.69)=>[[.65*r,.482],[.559*r,.56],[.43*r,h-.48],[.33*r,h-.29],[.32*r,h-.19],[.357*r,h-.106],[.437*r,h-.053],[.565*r,h-.022],[end*r,h+.009],[end*r,h+.045],[.66*r,h+.079],[.585*r,h+.095],[.57*r,h+.129],[.654*r,h+.162],[.648*r,h+.194],[.549*r,h+.214]];
function bezierRing(r, h, n, bulge=0){
 const g=new T.TorusGeometry(r,.015+bulge,10,n);
 g.rotateX(Math.PI/2);return centered(g,0,h,0);
}
function cross(segments){
 const s=new T.Shape();
 // Maltese-style rounded flaring lobes and soft, bridged inside corners.
 s.moveTo(-.099,.403);
 s.quadraticCurveTo(-.01,.448,.10,.402);
 s.quadraticCurveTo(.092,.332,.052,.279);
 s.quadraticCurveTo(.043,.242,.084,.252);
 s.quadraticCurveTo(.140,.279,.201,.307);
 s.quadraticCurveTo(.243,.222,.201,.126);
 s.quadraticCurveTo(.14,.152,.084,.174);
 s.quadraticCurveTo(.043,.186,.052,.146);
 s.quadraticCurveTo(.078,.079,.102,.035);
 s.quadraticCurveTo(.002,.001,-.102,.037);
 s.quadraticCurveTo(-.081,.075,-.053,.147);
 s.quadraticCurveTo(-.041,.187,-.084,.175);
 s.quadraticCurveTo(-.151,.145,-.203,.125);
 s.quadraticCurveTo(-.245,.215,-.201,.305);
 s.quadraticCurveTo(-.148,.285,-.084,.253);
 s.quadraticCurveTo(-.043,.241,-.052,.280);
 s.quadraticCurveTo(-.084,.333,-.099,.403);
 const g=new T.ExtrudeGeometry(s,{depth:.091,steps:1,bevelEnabled:true,bevelSegments:4,bevelSize:.022,bevelThickness:.018,curveSegments:segments<50?9:16});g.translate(0,1.989,-.0455);
 return g;
}
function engrave(centerY,kind,low){const paths=[];const d=kind==='k'?.107:.07;
 for(let side of [-1,1]) for(let l=-2;l<=2;l++){
   const i=l*.020, j=l*.029;
   const a=new T.CubicBezierCurve3(new T.Vector3(i*.55,centerY-.08,side*.061),new T.Vector3(i*.90,centerY-.025,side*.063),new T.Vector3(j*.96,centerY+.055,side*.064),new T.Vector3(j*1.39,centerY+d,side*.062));
   paths.push(new T.TubeGeometry(a,low?7:14,.0034,low?4:6,false));
 }
 return paths;
}
function crown(h, r, count, seg, queen=true){
 // Continuous lathed shell with an open bore and rounded, bevelled crest.
 const yrows=queen?[[.54,0],[.60,.05],[.76,.22],[.92,.38],[.99,.43],[1,.46],[.95,.497],[.89,.511],[.79,.495],[.74,.46],[.72,.405],[.61,.26],[.43,.107],[0,.107]]
  :[[.64,0],[.92,.051],[.99,.091],[1,.147],[1,.27],[.975,.31],[.927,.327],[.776,.327],[.714,.30],[.691,.269],[.691,.16],[.652,.109],[0,.109]];
 const ytop=queen?.18:.15;
 const geo=new T.LatheGeometry(yrows.map(([a,b])=>V(r*a,h+b)),seg);
 const p=geo.attributes.position;
 for(let row=0;row<yrows.length;row++) for(let k=0;k<=seg;k++){
   const j=k*yrows.length+row, a=k/seg*tau;
   let pulse=queen?Math.pow(.5+.5*Math.cos(a*count),1.4):T.MathUtils.smoothstep(.5+.5*Math.cos(a*count),.34,.64);
   const fade=queen?[0,0,.04,.56,.89,1,1,1,1,.89,.65,.30,0,0][row]:[0,0,0,.01,.35,1,1,1,1,.61,0,0,0][row];
   p.setY(j,p.getY(j)+ytop*(pulse-.52)*fade);
 }
 geo.computeVertexNormals();return geo;
}
function bishop(h,seg){
 const cap=turned([[0,h],[.150,h],[.208,h+.05],[.254,h+.127],[.258,h+.223],[.227,h+.317],[.176,h+.417],[.110,h+.502],[.053,h+.556],[0,h+.585]],seg,9);
 const a=cap.attributes.position,n=new T.Vector3();
 // A cut follows a diagonal plane, carved in from the obverse (not a decal).
 for(let j=0;j<a.count;j++){
  n.fromBufferAttribute(a,j);let s=n.y-h,theta=Math.atan2(n.x,n.z);let front=Math.pow(Math.max(0,Math.cos(theta-.20)),.35);
  let depth=(1-T.MathUtils.smoothstep(Math.abs(s-.354-n.x*.88),.025,.054))*.52*front*T.MathUtils.smoothstep(s,.166,.28)*(1-T.MathUtils.smoothstep(s,.405,.519));
  a.setXYZ(j,n.x*(1-depth),n.y,n.z*(1-depth));
 }
 cap.computeVertexNormals();
 return [cap,centered(new T.SphereGeometry(.061,seg,Math.floor(seg/2)),0,h+.588,0)];
}
function knight(low){
 const rec=horseData[low?'lite':'detail'],v=Uint8Array.from(atob(rec.v),x=>x.charCodeAt(0)),idx=Uint8Array.from(atob(rec.i),x=>x.charCodeAt(0)),src=new Int16Array(v.buffer),p=Float32Array.from(src,s=>s/16384);
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setIndex(new T.BufferAttribute(new Uint16Array(idx.buffer),1));g.computeVertexNormals();return g;
}
function merge(parts){
 const ps=[],ns=[],ix=[];let at=0;
 for(const g of parts){const p=g.attributes.position.array,n=g.attributes.normal.array;if(!p.length)continue;ps.push(p);ns.push(n);
   if(g.index)for(const i of g.index.array)ix.push(i+at);else for(let i=0;i<p.length/3;i++)ix.push(i+at);at+=p.length/3;
   g.dispose();
 }
 const p=new Float32Array(at*3),n=new Float32Array(at*3);let offset=0;
 for(let j=0;j<ps.length;j++){p.set(ps[j],offset);n.set(ns[j],offset);offset+=ps[j].length}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('normal',new T.BufferAttribute(n,3));g.setIndex(new T.BufferAttribute(at>65535?Uint32Array.from(ix):Uint16Array.from(ix),1));g.computeBoundingSphere();return g;
}
export function pieceGeometry(type,low){
 const key=type+(low?'L':'H');if(cache.has(key))return cache.get(key);
 const seg=low?40:76,r=rad[type],h=dim[type],arr=[];
 if(type==='n'){
  arr.push(turned([...base(r),[.765*r,.469],[.745*r,.489],[.689*r,.507],[.51*r,.518],[0,.518]],seg,3),knight(low),bezierRing(.283,.294,seg,.005));
 }else{
   let bas=base(r);
   if(type==='p')bas=bas.map(([x,y])=>[x,y*.68]);
   if(type==='r')bas=bas.map(([x,y])=>[x,y*.84]);
   const st=type==='p'?[[.659*r,.342],[.555*r,.39],[.467*r,.46],[.378*r,.57],[.37*r,.655],[.453*r,.706],[.604*r,.74],[.642*r,.781],[.573*r,.81],[.512*r,.84],[.54*r,.859],[.621*r,.897],[.583*r,.927],[.44*r,.938],[0,.939]]:type==='r'?[[.659*r,.46],[.507*r,.527],[.455*r,.665],[.493*r,.823],[.671*r,.882],[.767*r,.916],[.764*r,.95],[.68*r,.985],[0,.985]]:stem(r,h);
   if(type==='k')st.push([.559*r,h+.239],[.686*r,h+.346],[.91*r,h+.45],[.93*r,h+.495],[.84*r,h+.526],[.623*r,h+.545],[.48*r,h+.567],[.318*r,h+.579],[0,h+.579]);
   else if(type==='q')st.push([.505*r,h+.24],[.513*r,h+.29],[.52*r,h+.341],[0,h+.36]);
   else if(type==='b')st.push([.53*r,h+.242],[.42*r,h+.275],[0,h+.277]);
   arr.push(turned([...bas,...st],seg,low?2:3));
   if(type==='k'){arr.push(cross(seg),...engrave(2.294,type,low));}
   if(type==='q'){arr.push(crown(h+.297,.351,8,seg,true),centered(new T.SphereGeometry(.074,seg,seg/2),0,h+.859,0));}
   if(type==='b'){arr.push(...bishop(h+.212,seg));}
   if(type==='p'){arr.push(centered(new T.SphereGeometry(.213,seg,seg/2),0,1.093,0));}
   if(type==='r'){arr.push(crown(h+.020,.304,6,seg,false));}
 }
 const g=merge(arr);cache.set(key,g);return g;
}

