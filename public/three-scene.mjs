import * as T from './vendor/three.module.js';
import {pieceGeometry} from './atelier-pieces.mjs';
import {lightRoom, stoneMaterial, woodMaterial, lacquerReflection} from './atelier-materials.mjs';

const $=s=>document.querySelector(s), stage=$('#atelier-stage'), playing=$('#studio-board');
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const touch=matchMedia('(pointer: coarse)').matches;
const HOME={x:2.4,y:12.85,z:11.6}, FIXED=new T.Vector3(0,0,0), LOOK=new T.Vector3();
const prefs={quality:'auto',w:'ivory',b:'black'};
try{Object.assign(prefs,JSON.parse(localStorage.getItem('atelier-studio-v2'))||{})}catch{}
if(!['auto','high','low'].includes(prefs.quality))prefs.quality='auto';
for(const side of ['w','b'])if(!['ivory','black','amber','granite','onyx'].includes(prefs[side]))prefs[side]=side==='w'?'ivory':'black';
const persistent=()=>{try{localStorage.setItem('atelier-studio-v2',JSON.stringify(prefs))}catch{}};
let low=prefs.quality==='low'||prefs.quality==='auto'&&(touch||navigator.hardwareConcurrency<5);
let renderer, camera, scene, key, cold, frag, postCam, post, target, pano, raf=0, mode='intro', preferred=true, ctxLost=false, moving=null;
let width=0,height=0,dirty=true,lightDirty=true,orbitTheta,orbitPhi,orbitRadius,drawAt=0;
let current={}, state={}, count=0, introStart=performance.now(), startPromise=null;
const records=new Map(), fading=new Set(), preview=[], highlights=[], targets=new Set();
const vec=new T.Vector3(),ray=new T.Raycaster(),plane=new T.Plane(new T.Vector3(0,1,0),-.048), point=new T.Vector2(), canvasAlpha=new Map();
const introGroup=new T.Group(),gameGroup=new T.Group(),guideGroup=new T.Group();
const orbitStart=targetVec(HOME.x,HOME.y,HOME.z);
const studioDepth=new T.Vector3(-.25,1.16,2.15);
const lacquer={matrix:{value:new T.Matrix4()},image:{value:null},active:{value:0}};
let mirrorCamera,mirrorTarget;
const marbleMaterials=new Map();

function targetVec(x,y,z){return new T.Vector3(x,y,z)}
const xyz=s=>targetVec(s.charCodeAt(0)-97-3.5,.050,4.5-Number(s[1]));
const coord=(x,z)=>{let f=Math.floor(x+4),r=8-Math.floor(z+4);return f>=0&&f<8&&r>=1&&r<=8?String.fromCharCode(97+f)+r:null};
const mix=T.MathUtils.lerp, ease=p=>p*p*(3-2*p);
function ground(r,g,b){const key=[r,g,b].join();if(canvasAlpha.has(key))return canvasAlpha.get(key);
 let c=document.createElement('canvas');c.width=c.height=96;let ctx=c.getContext('2d'),gr=ctx.createRadialGradient(48,48,0,48,48,48);
 gr.addColorStop(0,'rgba('+key+',.98)');gr.addColorStop(.22,'rgba('+key+',.80)');gr.addColorStop(.49,'rgba('+key+',.34)');gr.addColorStop(.77,'rgba('+key+',.09)');gr.addColorStop(1,'rgba('+key+',0)');ctx.fillStyle=gr;ctx.fillRect(0,0,96,96);
 let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;canvasAlpha.set(key,t);return t;
}
function rounded(w,h,d,r=.045,b=.018){
 const l=-w/2,R=w/2,F=d/2,B=-d/2,s=new T.Shape();
 s.moveTo(l+r,B);s.lineTo(R-r,B);s.quadraticCurveTo(R,B,R,B+r);s.lineTo(R,F-r);s.quadraticCurveTo(R,F,R-r,F);
 s.lineTo(l+r,F);s.quadraticCurveTo(l,F,l,F-r);s.lineTo(l,B+r);s.quadraticCurveTo(l,B,l+r,B);
 const g=new T.ExtrudeGeometry(s,{depth:Math.max(.002,h-2*b),steps:1,bevelEnabled:b>0,bevelSize:b,bevelThickness:b,bevelSegments:3,curveSegments:6});
 g.rotateX(-Math.PI/2);g.translate(0,-h/2+b,0);g.computeBoundingSphere();return g;
}
function mesh(g,m,x,y,z,cast=false,receive=true,parent=scene){const o=new T.Mesh(g,m);o.castShadow=cast;o.receiveShadow=receive;o.position.set(x,y,z);parent.add(o);return o}
function brass(antique=0){return new T.MeshPhysicalMaterial({color:antique?0x8a6435:0xc5a46c,metalness:.83,roughness:.26,clearcoat:.25,envMapIntensity:1.35})}
function instanced(geo,mat,positions){const group=new T.InstancedMesh(geo,mat,positions.length),sm=new T.Matrix4();positions.forEach(([x,y,z],j)=>group.setMatrixAt(j,sm.makeTranslation(x,y,z)));group.receiveShadow=true;scene.add(group);return group}
function inlay(length,depth,y,mat,z=4.24){let g=new T.BoxGeometry(length,.01,depth);for(const s of [-1,1]){mesh(g,mat,0,y,s*z);let m=mesh(g,mat,s*z,y,0);m.rotation.y=Math.PI/2;}}
function board(){
 const walnut=woodMaterial('walnut',3,low),trim=woodMaterial('trim',9,low),metal=brass(1);
 mesh(rounded(8.84,.34,8.84,.13,.041),walnut,0,-.272,0,true);
 mesh(rounded(8.99,.067,8.99,.155,.018),trim,0,-.452,0,true);
 mesh(rounded(8.78,.078,8.78,.127,.019),trim,0,-.072,0,true);
 mesh(rounded(8.65,.077,8.65,.103,.015),walnut,0,-.017,0);
 inlay(8.56,.016,.031,metal,4.278);inlay(8.10,.009,.034,metal,4.05);
 const tiles=rounded(.974,.043,.974,.012,.006),m=[woodMaterial('walnut',6,low),woodMaterial('maple',6,low),woodMaterial('walnut',7,low),woodMaterial('maple',3,low),woodMaterial('walnut',2,low),woodMaterial('maple',13,low),woodMaterial('walnut',15,low),woodMaterial('maple',11,low)];
 const rows=Array.from({length:8},()=>[]);
 for(let f=0;f<8;f++)for(let r=1;r<=8;r++)rows[2*((f*7+r*3)%4)+(f+r+1)%2].push([f-3.5,.025,4.5-r]);
 rows.forEach((p,i)=>instanced(tiles,lacquerReflection(m[i],lacquer),p));
 const marks=document.createElement('canvas');marks.width=1024;marks.height=64;let ctx=marks.getContext('2d');ctx.font='26px Georgia, serif';ctx.textAlign='center';ctx.fillStyle='#c2995f';
 for(let j=0;j<8;j++){ctx.fillText('abcdefgh'[j],(j+.5)*128,25);ctx.fillText(String(j+1),(j+.5)*128,55)}
 const tex=new T.CanvasTexture(marks);tex.colorSpace=T.SRGBColorSpace;
 for(let s of [-1,1]){
  let mat=new T.MeshBasicMaterial({map:tex.clone(),transparent:true,opacity:.86,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});mat.map.repeat.set(1,.5);mat.map.offset.y=.5;mat.map.needsUpdate=true;
  let a=mesh(new T.PlaneGeometry(8,.22).rotateX(-Math.PI/2),mat,0,.045,4.15*s,false,false,guideGroup);if(s<0)a.rotation.y=Math.PI;
  let mat2=mat.clone();mat2.map=tex.clone();mat2.map.repeat.set(1,.5);mat2.map.needsUpdate=true;
  let b=mesh(new T.PlaneGeometry(8,.22).rotateX(-Math.PI/2),mat2,4.15*s,.045,0,false,false,guideGroup);b.rotation.y=Math.PI/2;
 }
 scene.add(guideGroup);guideGroup.visible=false;
 for(let i=0;i<64;i++){
  let g=new T.Group();g.visible=false;g.position.y=.056;
  let disc=new T.Mesh(new T.CircleGeometry(.076,26).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xe8ba68,transparent:true,opacity:.83,depthWrite:false,toneMapped:false}));
  let ring=new T.Mesh(new T.RingGeometry(.337,.366,48).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xdcb475,transparent:true,opacity:.85,depthWrite:false,toneMapped:false}));
  let halo=new T.Mesh(new T.PlaneGeometry(1.12,1.12).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:ground(198,146,72),transparent:true,opacity:.24,depthWrite:false,toneMapped:false}));
  g.add(halo,disc,ring);scene.add(g);highlights.push({g,disc,ring,halo});
 }
}
function backdrop(){
 const table=woodMaterial('table',23,low),walls=woodMaterial('panels',5,low),trim=woodMaterial('trim',1,low);
 mesh(rounded(28,.68,18,.55,.10),table,0,-.84,-.9,true);
 let floor=new T.MeshStandardMaterial({color:0x18100b,roughness:.69});mesh(new T.BoxGeometry(52,.30,46),floor,0,-1.49,-1);
 let wallG=rounded(36,.31,13,.2,.04);wallG.rotateX(Math.PI/2);mesh(wallG,walls,0,4.56,-8.65);
 let wallSide=rounded(25,.31,13,.2,.04);wallSide.rotateX(Math.PI/2);wallSide.rotateY(Math.PI/2);for(let j of [-1,1])mesh(wallSide,walls,j*11,4.56,-.7);
 let r=rounded(2.5,.14,4.8,.08,.035);r.rotateX(Math.PI/2);let inner=rounded(2.13,.06,4.4,.09,.026);inner.rotateX(Math.PI/2);
 for(let j=-5;j<=5;j++){mesh(r,trim,2.73*j,2.46,-8.38,false,false);mesh(inner,walls,2.73*j,2.45,-8.26,false,false);}
 let bar=new T.BoxGeometry(32,.15,.17);for(let y of [.03,4.96,5.21,6.52])mesh(bar,trim,0,y,-8.32,false,false);
 const corner1=new T.MeshBasicMaterial({color:0x211110}), corner2=brass(1);
 for(const [x,y,z] of [[-5.7,3.3,-8.03],[5.45,3.56,-8.05],[-2.6,4.25,-8.08],[8.5,4.12,-8.0]]){
   let glow=new T.Sprite(new T.SpriteMaterial({map:ground(250,153,67),color:0xffffff,opacity:.80,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));glow.scale.set(1.55,1.55,1);glow.position.set(x,y+.28,z+.01);scene.add(glow);
   let lamp=mesh(new T.SphereGeometry(.073,14,8),new T.MeshBasicMaterial({color:0xffbc73,toneMapped:false}),x,y+.23,z+.07,false,false);lamp.scale.set(.85,1.47,.85);
   mesh(new T.SphereGeometry(.11,16,10),corner2,x,y,z,false,false);
   mesh(new T.BoxGeometry(.05,.48,.07),corner1,x,y-.19,z-.016,false,false);
 }
}
function getMat(side,seed){
 const key=([prefs[side],seed,low]).join(':');
 if(!marbleMaterials.has(key))marbleMaterials.set(key,stoneMaterial(prefs[side],seed,low));return marbleMaterials.get(key)
}
function makePiece(p,seed,parent,scale=1){
 let g=new T.Group(),kind=p.type,side=p.color;
 let sculpture=mesh(pieceGeometry(kind,low),getMat(side,seed),0,0,0,true,true,g);
 // A soft shadow decal provides immediate contact even on mobile; the light shadow remains dynamic.
 let m=new T.MeshBasicMaterial({map:ground(13,8,6),opacity:.36,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
 let shade=mesh(new T.PlaneGeometry(1.05,1.05).rotateX(-Math.PI/2),m,0,.005,0,false,false,g);
 g.scale.setScalar(scale);g.rotation.y=kind==='n'?(side==='w'?Math.PI-.54:-.47):kind==='b'?(side==='w'?-.18:Math.PI+.2):.20;
 parent.add(g);g.userData={kind,side,seed,sculpture,shade,stagedScale:scale};return g;
}
const setPreview=[
 ['n','w',-.47,2.34,1.045,-.21],['p','b',.79,2.34,1.22,.26],
 ['k','w',-2.65,-.50,1,-.14],['q','b',.55,-.85,1,.28],['b','w',2.43,-.89,1,.47],
 ['r','b',-1.52,-1.22,1,.24],['k','b',2.45,-2.75,.99,-.25],['q','w',-1.7,-3.24,1.02,.2],
 ['n','b',-.22,-2.22,.96,2.65],['r','w',3.34,-.48,.94,-.1],['b','b',-3.50,-1.96,1.02,-.43],
 ['p','w',-.55,-1.55,.98,.5],['p','b',-.99,-3.19,.83,.4],['p','w',3.3,1.46,.82,.4],
];
function vignettePieces(){
 for(const [type,color,x,z,scale,a] of setPreview){
  const g=makePiece({type,color},count++,introGroup,scale);g.position.set(x,.05,z);g.rotation.y=a;preview.push(g);
 }
}
function changeSize(){
 if(!renderer||!renderer.domElement.isConnected)return;
 const d=renderer.domElement.parentElement.getBoundingClientRect();
 if(d.width<10||d.height<10)return;
 let w=Math.min(1920,Math.round(d.width)),h=Math.min(1280,Math.round(d.height));
 if(w===width&&h===height)return;
 width=w;height=h;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
 if(target){let pr=renderer.getPixelRatio();target.setSize(Math.round(w*pr),Math.round(h*pr))}
 dirty=true;
}
function postEffect(){
 target=new T.WebGLRenderTarget(2,2,{type:T.HalfFloatType,depthBuffer:true});
 target.depthTexture=new T.DepthTexture(2,2,T.UnsignedIntType);frag=new T.Scene();
 postCam=new T.OrthographicCamera(-1,1,1,-1,0,1);
 post=new T.ShaderMaterial({uniforms:{image:{value:target.texture},depth:{value:target.depthTexture},size:{value:new T.Vector2(2,2)},focus:{value:6.2},lens:{value:1},near:{value:.1},far:{value:65}},depthWrite:false,depthTest:false,
 vertexShader:'varying vec2 vP;void main(){vP=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:String.raw`
 #include <common>
 #include <packing>
 varying vec2 vP;uniform sampler2D image;uniform sampler2D depth;uniform vec2 size;uniform float focus,lens,near,far;
 void main(){
   float dep=texture2D(depth,vP).x;float z=-perspectiveDepthToViewZ(dep,near,far);
   float coc=clamp(abs(z-focus)/max(z,.1)*.036*lens,0.,.016*lens);
   vec2 stepUV=vec2(size.y/size.x,1.)*coc;
   vec4 base=texture2D(image,vP); vec3 color=base.rgb*2.;float w=2.;
   for(int i=0;i<12;i++){
     float k=float(i);float a=k*2.3999632;float r=sqrt((k+.5)/12.);
     vec2 uv=vP+vec2(cos(a),sin(a))*r*stepUV;
     float q=-perspectiveDepthToViewZ(texture2D(depth,uv).x,near,far);
     float wt=smoothstep(-.19,.14,q-z+max(.075,coc*17.))*(1.-.74*smoothstep(.51,2.15,q-z));
     color+=texture2D(image,uv).rgb*wt;w+=wt;
   }
   vec2 p=vP-.5;float shade=1.-.25*smoothstep(.17,.62,length(p*vec2(1.,1.18)));
   gl_FragColor=vec4(color/w*shade,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
 }
 `});frag.add(new T.Mesh(new T.PlaneGeometry(2,2),post));
}
function optionalQuality(){
 low=prefs.quality==='low'||prefs.quality==='auto'&&(touch||navigator.hardwareConcurrency<5);
 if(renderer){renderer.setPixelRatio(low?Math.min(devicePixelRatio,1.13):Math.min(devicePixelRatio,1.48));width=0;height=0;changeSize();renderer.shadowMap.enabled=!low;renderer.shadowMap.needsUpdate=true}
 for(const g of [...records.values(),...preview,...fading]){
  let u=g.userData;u.sculpture.geometry=pieceGeometry(u.kind,low);u.sculpture.material=getMat(u.side,u.seed);
 }
 dirty=true;lightDirty=true;
}
function mount(where){
 if(!renderer)return;
 if(renderer.domElement.parentElement!==where)where.append(renderer.domElement);
 renderer.domElement.style.removeProperty('display');
 width=0;height=0;changeSize();lightDirty=true;dirty=true;
}
function gameView(silent=false){
 if(!renderer||ctxLost||!preferred){
   playing.hidden=true;$('#flat-rim').classList.remove('board-visually-hidden');if(!silent)$('body').classList.remove('atelier-playing');return false;
 }
 playing.hidden=false; $('#flat-rim').classList.add('board-visually-hidden');
 document.body.classList.add('atelier-playing');mount(playing);guideGroup.visible=true;dirty=true;return true;
}
function introView(){if(!renderer||ctxLost)return;
 if(mode==='play'){mode='intro';gameGroup.visible=false;guideGroup.visible=false;introGroup.visible=true;$('.atelier-controls').classList.remove('active');for(let h of highlights)h.g.visible=false;playing.hidden=true;$('#flat-rim').classList.remove('board-visually-hidden');document.body.classList.remove('atelier-playing','atelier-in-game')}
 for(const g of preview)g.scale.setScalar(g.userData.stagedScale);mount(stage);introStart=performance.now();lightDirty=true;dirty=true;
}
function cameraParams(t=0){
 const narrow=width/height<1.12;
 const base=narrow?targetVec(-.40,1.67,7.52):targetVec(-.70,1.82,6.48);
 const look=narrow?targetVec(.07,.79,1.64):targetVec(-1.29,1.04,1.13);
 base.x+=Math.sin(t*.28)*.135;base.y+=Math.sin(t*.23)*.038;look.x+=Math.sin(t*.18)*.102;
 return {base,look,fov:narrow?53:44};
}
function applyCamera(now){
 if(mode==='intro'||mode==='transition'){
  let a=cameraParams(reduced?0:(now-introStart)*.001);
  if(mode==='transition'){
    let s=transition?ease(transition.progress):1;
    camera.position.copy(a.base).lerp(orbitStart,s);LOOK.copy(a.look).lerp(FIXED,s);camera.fov=mix(a.fov,35,s);
  }else{camera.position.copy(a.base);LOOK.copy(a.look);camera.fov=a.fov;}
 }else{
    camera.fov=width/height<.91?39:35;
    if(moving){
      let t=ease(Math.min(1,(now-moving.at)/465));orbitTheta=mix(moving.from,moving.to,t);if(t>=1)moving=null;
    }
    camera.position.set(orbitRadius*Math.sin(orbitPhi)*Math.sin(orbitTheta),orbitRadius*Math.cos(orbitPhi),orbitRadius*Math.sin(orbitPhi)*Math.cos(orbitTheta));
    LOOK.set(0,.14,0);
 }
 camera.lookAt(LOOK);
 camera.updateProjectionMatrix();camera.updateMatrixWorld();
}
function render(now){
 if(!renderer||ctxLost||!width||!height)return;
 let visible=renderer.domElement.getBoundingClientRect();
 if(visible.bottom<-.4*height||visible.top>innerHeight+.4*height)return;
 applyCamera(now);
 if(lightDirty){renderer.shadowMap.needsUpdate=true;lightDirty=false;}
 lacquer.active.value=0;
 if(!low){
  // Planar reflection at low resolution. The cabinet uses the local HDR stage.
  const h=.046;
  mirrorCamera.position.set(camera.position.x,2*h-camera.position.y,camera.position.z);
  mirrorCamera.up.set(0,-1,0);
  mirrorCamera.lookAt(LOOK.x,2*h-LOOK.y,LOOK.z);
  mirrorCamera.projectionMatrix.copy(camera.projectionMatrix);
  mirrorCamera.updateMatrixWorld();
  lacquer.matrix.value.multiplyMatrices(mirrorCamera.projectionMatrix,mirrorCamera.matrixWorldInverse);
  const hide=scene.children.filter(o=>o.visible&&!o.isLight&&o!==introGroup&&o!==gameGroup);
  const shades=(mode==='intro'||introGroup.visible?preview:[...records.values()]).map(g=>g.userData.shade).filter(m=>m.visible);
  hide.forEach(o=>o.visible=false);shades.forEach(s=>s.visible=false);
  const shadow=renderer.shadowMap.needsUpdate;renderer.shadowMap.needsUpdate=false;
  renderer.setRenderTarget(mirrorTarget);renderer.render(scene,mirrorCamera);renderer.setRenderTarget(null);
  renderer.shadowMap.needsUpdate=shadow;
  hide.forEach(o=>o.visible=true);shades.forEach(s=>s.visible=true);
  lacquer.active.value=1;
 }
 const blur=!low&&(mode==='intro'||mode==='transition');
 if(blur){
   post.uniforms.size.value.set(target.width,target.height);
   vec.copy(studioDepth).applyMatrix4(camera.matrixWorldInverse);
   post.uniforms.focus.value=-vec.z;
   post.uniforms.lens.value=mode==='transition'?1-(transition?.progress||0):1;
   renderer.setRenderTarget(target);renderer.render(scene,camera);
   renderer.setRenderTarget(null);renderer.render(frag,postCam);
 }else renderer.render(scene,camera);
}
function animate(now){
 raf=requestAnimationFrame(animate);
 if(!renderer||ctxLost)return;
 let m=false;
 for(const g of records.values()){
  let a=g.userData.motion;if(!a)continue;
  let t=Math.min(1,(now-a.at)/a.duration),s=ease(t);
  g.position.copy(a.from).lerp(a.to,s);g.userData.sculpture.position.y=mix(a.startY,a.endY,s)+a.arc*Math.sin(t*Math.PI);
  if(t>=1)g.userData.motion=null;m=true;
 }
 for(const g of fading){let t=Math.min(1,(now-g.userData.gone)/320);g.position.y=.05+ease(t)*.41;g.scale.setScalar(1-ease(t));if(t>=1){gameGroup.remove(g);g.userData.shade.material.dispose();fading.delete(g)}m=true;}
 if(transition){
   transition.progress=Math.min(1,(now-transition.at)/transition.duration);
   const outro=1-ease(T.MathUtils.clamp((transition.progress-.28)/.38,0,1));
   const reveal=ease(T.MathUtils.clamp((transition.progress-.43)/.43,0,1));
   introGroup.visible=outro>.01;gameGroup.visible=reveal>.01;
   for(const g of preview)g.scale.setScalar(g.userData.stagedScale*outro);
   for(let g of records.values())g.scale.setScalar(reveal);
   lightDirty=true;
   if(transition.progress>=1){let done=transition.done;transition=null;done();}m=true;
 }
 let idle=mode==='intro'&&!reduced&&now-drawAt>(low?65:34);
 if(m){dirty=true;lightDirty=true;}
 if(dirty||moving||idle){dirty=false;drawAt=now;render(now);}
}
let transition=null;
function init(){
 if(renderer)return true;
 const c=document.createElement('canvas'),gl=c.getContext('webgl2',{alpha:false,antialias:true,powerPreference:low?'low-power':'high-performance',depth:true});
 if(!gl)return false;
 try{
  renderer=new T.WebGLRenderer({canvas:c,context:gl,alpha:false,antialias:!low});
  renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.96;
  renderer.setPixelRatio(low?Math.min(devicePixelRatio,1.13):Math.min(devicePixelRatio,1.48));renderer.shadowMap.enabled=!low;renderer.shadowMap.type=T.PCFShadowMap;renderer.shadowMap.autoUpdate=false;
  c.className='atelier-canvas';c.tabIndex=-1;c.setAttribute('role','img');c.setAttribute('aria-label','Интерактивная трёхмерная шахматная доска');
  scene=new T.Scene();scene.background=new T.Color('#21150e');scene.fog=new T.FogExp2('#221713',.020);
  pano=lightRoom();scene.environment=pano;scene.environmentIntensity=1.04;
  camera=new T.PerspectiveCamera(40,1,.1,65);mirrorCamera=camera.clone();mirrorTarget=new T.WebGLRenderTarget(512,340,{type:T.HalfFloatType,depthBuffer:true});lacquer.image.value=mirrorTarget.texture;
  const h=new T.HemisphereLight(0xded9d4,0x7d4932,.95);scene.add(h);
  key=new T.DirectionalLight(0xffd7ad,2.72);key.position.set(-5.05,8.4,6.5);key.castShadow=true;key.shadow.mapSize.set(2048,2048);key.shadow.camera.left=-7.5;key.shadow.camera.right=7.5;key.shadow.camera.top=7.5;key.shadow.camera.bottom=-7.5;key.shadow.camera.near=.6;key.shadow.camera.far=26;key.shadow.normalBias=.017;key.shadow.bias=-.00035;key.shadow.radius=3;scene.add(key);
  cold=new T.DirectionalLight(0xb8d1ff,1.9);cold.position.set(5.4,4.1,-6.3);scene.add(cold);
  const fill=new T.PointLight(0xffb874,3.2,8,2);fill.position.set(-1,3.7,-2.95);scene.add(fill);
  backdrop();board();vignettePieces();gameGroup.visible=false;scene.add(introGroup,gameGroup);
  orbitRadius=orbitStart.length();orbitTheta=Math.atan2(orbitStart.x,orbitStart.z);orbitPhi=Math.acos(orbitStart.y/orbitRadius);
  postEffect();listen(c);new ResizeObserver(changeSize).observe(stage);new ResizeObserver(changeSize).observe(playing);
  addEventListener('resize',()=>{dirty=true;changeSize()});
  addEventListener('scroll',()=>{dirty=true},{passive:true});
  c.addEventListener('webglcontextlost',e=>{e.preventDefault();ctxLost=true;document.body.classList.remove('atelier-ready','atelier-playing');$('#flat-rim').classList.remove('board-visually-hidden');playing.hidden=true});
  c.addEventListener('webglcontextrestored',()=>{ctxLost=false;document.body.classList.add('atelier-ready');if(mode==='play'&&preferred)gameView();else if(mode==='intro')introView();dirty=lightDirty=true;});
  introView();document.body.classList.add('atelier-ready');raf=requestAnimationFrame(animate);return true;
 }catch(e){console.warn('Сцена 3D не запустилась; оставлен режим 2D.',e);renderer?.dispose();renderer=null;return false;}
}
function showHints(){
 let k=0;
 const push=(s,t)=>{
  if(!s||!highlights[k])return;let o=highlights[k++];let p=xyz(s);o.g.position.set(p.x,.05,p.z);o.g.visible=true;o.disc.visible=t==='move';o.ring.visible=t==='take'||t==='pick';o.halo.material.opacity=t==='pick'?.77:t==='last'?.39:t==='take'?.55:.29;
 };
 if(mode==='play'&&preferred){if(state.last)state.last.filter(s=>s!==state.selected&&!targets.has(s)).forEach(s=>push(s,'last'));for(const s of targets)push(s,current[s]?'take':'move');push(state.selected,'pick');}
 for(;k<highlights.length;k++)highlights[k].g.visible=false;dirty=true;
}
function slide(g,to,arc,now,endY=0){
 g.userData.motion={at:now,from:g.position.clone(),to,duration:reduced?6:arc>.12?386:190,arc,startY:g.userData.sculpture.position.y,endY};
}
function syncPieces(){
 if(!renderer)return;
 const gone=new Map(records),fresh=new Map(),now=performance.now(),started=mode==='play'&&records.size>0,selected=state.selected;
 // First retain the same color and role in place; then use the known move and nearest residual match for castling/undo.
 for(const [sq,p] of Object.entries(current)){
  const held=gone.get(sq);if(!held||held.userData.kind!==p.type||held.userData.side!==p.color)continue;fresh.set(sq,held);gone.delete(sq);
 }
 for(const [sq,p] of Object.entries(current)){
  if(fresh.has(sq))continue;
  let close=null;
  if(started){
   let rank=Number(sq[1]),f=sq.charCodeAt(0),dist=Infinity;
   for(let [old,g] of gone){
    if(g.userData.kind!==p.type||g.userData.side!==p.color)continue;
    let d=Math.hypot(old.charCodeAt(0)-f,+old[1]-rank);
    if(state.last?.[0]===old&&state.last?.[1]===sq)d=-1;
    if(d<dist){dist=d;close=old;}
   }
  }
  let g=close?gone.get(close):makePiece(p,count++,gameGroup);
  if(close)gone.delete(close);else g.position.copy(xyz(sq));
  fresh.set(sq,g);
  if(started&&close)slide(g,xyz(sq),p.type==='n'?.45:.18,now,0);
 }
 for(const g of gone.values()){if(started&&!reduced){g.userData.gone=now;fading.add(g)}else{gameGroup.remove(g);g.userData.shade.material.dispose();}}
 records.clear();for(const [sq,g] of fresh){const end=sq===selected?.195:0;let u=g.userData;
   records.set(sq,g);g.scale.setScalar(1);
   if(u.motion){u.motion.endY=end;}else if(Math.abs(u.sculpture.position.y-end)>.004)slide(g,xyz(sq),0,now,end);
 }
 showHints();dirty=lightDirty=true;
}
function listen(c){
 let pressed=new Map(),gesture=null,pinch=null;
 c.addEventListener('contextmenu',e=>e.preventDefault());
 c.addEventListener('pointerdown',e=>{
    if(mode!=='play'||!preferred)return;pressed.set(e.pointerId,{x:e.clientX,y:e.clientY});c.setPointerCapture(e.pointerId);
    if(pressed.size===1)gesture={x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,drag:e.button!==0};
    else if(pressed.size===2){let [a,b]=[...pressed.values()];pinch=Math.hypot(a.x-b.x,a.y-b.y);if(gesture)gesture.drag=true;}
 });
 c.addEventListener('pointermove',e=>{
   if(!pressed.has(e.pointerId)||!gesture)return;pressed.set(e.pointerId,{x:e.clientX,y:e.clientY});
   if(pressed.size===2){let [a,b]=[...pressed.values()],next=Math.hypot(a.x-b.x,a.y-b.y);if(pinch)orbitRadius=T.MathUtils.clamp(orbitRadius*(pinch/next),6.1,25);pinch=next;dirty=true;return;}
   let x=e.clientX,y=e.clientY;if(Math.hypot(x-gesture.startX,y-gesture.startY)>5)gesture.drag=true;
   if(gesture.drag){orbitTheta-=(x-gesture.x)*.0095;orbitPhi=T.MathUtils.clamp(orbitPhi-(y-gesture.y)*.008,.18,1.30);moving=null;dirty=true}
   gesture.x=x;gesture.y=y;
 });
 const up=e=>{
   if(!pressed.has(e.pointerId))return;pressed.delete(e.pointerId);
   if(!pressed.size){
    if(!gesture?.drag&&e.type==='pointerup'){pick(e.clientX,e.clientY);}
    gesture=null;pinch=null;
   }else if(pressed.size===1){const a=[...pressed.values()][0];gesture={x:a.x,y:a.y,startX:a.x,startY:a.y,drag:true};}
 };
 c.addEventListener('pointerup',up);c.addEventListener('pointercancel',up);
 c.addEventListener('wheel',e=>{if(mode!=='play'||!preferred)return;e.preventDefault();orbitRadius=T.MathUtils.clamp(orbitRadius*Math.exp(Math.sign(e.deltaY)*.115),6.1,25);dirty=true;},{passive:false});
}
function pick(x,y){
 const r=renderer.domElement.getBoundingClientRect();point.set((x-r.left)/r.width*2-1,1-(y-r.top)/r.height*2);ray.setFromCamera(point,camera);
 const groundSquare=ray.ray.intersectPlane(plane,vec)?coord(vec.x,vec.z):null;
 if(groundSquare&&targets.has(groundSquare)){state.onSelect?.(groundSquare);return;}
 const hit=ray.intersectObjects([...records.values()].map(g=>g.userData.sculpture),false)[0];
 if(hit){
  let sq=[...records].find(([,g])=>g.userData.sculpture===hit.object)?.[0];
  if(sq&&(current[sq]?.color===state.turn||targets.has(sq))){state.onSelect?.(sq);return;}
 }
 if(groundSquare)state.onSelect?.(groundSquare);
}
export function mountStudio(){
 const ok=init();
 for(const [name,id] of [['w','#white-material'],['b','#black-material'],['quality','#quality']]){
   const sel=$(id);if(!sel)continue;sel.value=prefs[name];
   sel.addEventListener('change',()=>{prefs[name]=sel.value;persistent();optionalQuality()});
 }
 return ok;
}
export function renderChess(position,params={}){current=position;let prev=state.flipped;state=params;targets.clear();state.targets?.forEach(s=>targets.add(s));
 if(renderer){if(prev!==undefined&&prev!==state.flipped&&mode==='play'){moving={at:performance.now(),from:orbitTheta,to:orbitTheta+Math.PI};}
 syncPieces();}
}
export function startStudio(){
 if(startPromise)return startPromise;
 if(mode==='play')return Promise.resolve(preferred&&gameView());
 if(!renderer||ctxLost){mode='play';document.body.classList.add('atelier-in-game');return Promise.resolve(false);}
 if(!preferred){mode='play';document.body.classList.add('atelier-in-game');return Promise.resolve(false);}
 let gameActive=()=>{
   mode='play';introGroup.visible=false;gameGroup.visible=true;for(let g of records.values())g.scale.setScalar(1);
   document.body.classList.replace('atelier-transition','atelier-in-game')||document.body.classList.add('atelier-in-game');gameView();showHints();lightDirty=dirty=true;
 };
 if(reduced){gameActive();return Promise.resolve(true);}
 mode='transition';document.body.classList.add('atelier-transition');startPromise=new Promise(resolve=>{transition={at:performance.now(),progress:0,duration:1170,done:()=>{gameActive();startPromise=null;resolve(true)}}});
 return startPromise;
}
export function enable3d(){preferred=true;if(mode==='play')return gameView();return !!renderer;}
export function disable3d(){preferred=false;document.body.classList.remove('atelier-playing');playing.hidden=true;$('#flat-rim').classList.remove('board-visually-hidden');return false;}
export function resetCamera(){
 const root=Math.atan2(orbitStart.x,orbitStart.z)+(state.flipped?Math.PI:0);
 const d=((root-orbitTheta+3*Math.PI)%(2*Math.PI))-Math.PI;moving={at:performance.now(),from:orbitTheta,to:orbitTheta+d};
 orbitPhi=Math.acos(orbitStart.y/orbitStart.length());orbitRadius=orbitStart.length();dirty=true;
}
export function cinemaAgain(){preferred=true;introView();}
export function is3d(){return mode==='play'&&preferred&&!!renderer&&!ctxLost;}
export function zoomCamera(delta){orbitRadius=T.MathUtils.clamp(orbitRadius+delta,6.1,25);dirty=true;}
export function orbitCamera(delta){orbitTheta+=delta;moving=null;dirty=true;}

