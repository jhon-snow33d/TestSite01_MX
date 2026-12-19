import * as T from './vendor/three.module.js';
export const stoneNames={ivory:'Кремовый мрамор',black:'Чёрный оникс',amber:'Янтарный мрамор',granite:'Полированный гранит',onyx:'Белый оникс'};
const st={
 ivory:['#f0e3cb','#8b6347','#b59a7b',.172,.96,.57,0],
 black:['#111115','#ceae77','#777d86',.160,.91,.59,0],
 amber:['#d2a35b','#3e2314','#88522d',.175,1,.59,0],
 granite:['#a69b85','#282728','#e2d6c3',.255,.68,.92,1],
 onyx:['#f3eadb','#aeaba3','#cbb69c',.147,.92,.56,0]
};
const shader=String.raw`
varying vec3 vAtelier;
uniform vec3 atelierA;
uniform vec3 atelierB;
uniform vec3 atelierC;
uniform vec4 atelierParams;
uniform vec3 atelierShift;
float hashAt(vec3 p){p=fract(p*.3183099+vec3(.117,.243,.537));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noiseAt(vec3 x){vec3 p=floor(x);vec3 f=fract(x);f=f*f*(3.-2.*f);
return mix(mix(mix(hashAt(p),hashAt(p+vec3(1,0,0)),f.x),mix(hashAt(p+vec3(0,1,0)),hashAt(p+vec3(1,1,0)),f.x),f.y),mix(mix(hashAt(p+vec3(0,0,1)),hashAt(p+vec3(1,0,1)),f.x),mix(hashAt(p+vec3(0,1,1)),hashAt(p+vec3(1,1,1)),f.x),f.y),f.z);}
float fbmAt(vec3 u){return (noiseAt(u)*.57+noiseAt(u*2.11+13.)*.28+noiseAt(u*4.23+7.)*.15);}
vec3 grainAt(vec3 point){
 vec3 q=point+atelierShift;
 if(atelierParams.w>1.){
   q=mat3(.96,.0,.283, .0,1.,.0, -.283,.0,.96)*q;
   vec3 v=q*vec3(.61,4.69,3.54);
   float f=fbmAt(v);float warp=fbmAt(v*.29+5.);
   float annual=sin((v.z*.71+v.y*.75+f*3.35+warp*3.5)*4.1)*.5+.5;
   float fibre=noiseAt(v*vec3(.64,13.,10.));
   return vec3(smoothstep(.07,.95,f*.65+annual*.18+fibre*.15), .03+annual*.31,fibre*.55+annual*.43);
 }
 vec3 v=mat3(.82,.39,.41,-.46,.88,.15,-.31,-.31,.90)*q*vec3(1.7,1.35,2.25);
 float f=fbmAt(v*1.31+4.6), w=fbmAt(v*.56+25.);
 if(atelierParams.w>.5){
   float g=noiseAt(v*96.), g2=noiseAt(v*41.+21.);
   float speck=smoothstep(.56,.85,g*.61+g2*.39)*.81;
   return vec3(speck,g2*.42,g*.54+g2*.46);
 }
 float phase=(dot(v,vec3(.64,.97,.44))+f*1.80+w*2.55+noiseAt(v*6.5)*.13)*3.14159;
 float line=pow(1.-abs(sin(phase)),8.4);
 float cloud=pow(1.-abs(sin(phase*.47+f*.43)),3.5);
 float micro=noiseAt(v*124.);
 float vein=line*smoothstep(.21,.69,fbmAt(v*.72+10.));
 return vec3(mix(cloud*.10,vein,.82),cloud*.44,micro*.46+vein*.36+cloud*.18);
}
vec3 reliefAt(vec3 N,vec3 P,float h){
 vec3 dx=dFdx(P),dy=dFdy(P);
 vec3 sx=cross(dy,N),sy=cross(N,dx);
 float d=dot(dx,sx);
 if(abs(d)<1.e-9)return N;
 return normalize(N-((dFdx(h)*sx+dFdy(h)*sy)/d));
}
`;

function patternMaterial({id,pal,rough,mark,depth,mode,polish,seed,low,env=1.2,bump=.0023}) {
 const m=new T.MeshPhysicalMaterial({color:0xffffff,roughness:rough,metalness:mode>1?.04:.065,envMapIntensity:env,clearcoat:polish,clearcoatRoughness:Math.max(.08,rough*.72),ior:1.51,reflectivity:.56});
 m.name=id;
 const off=new T.Vector3(((seed*1.831)%13)-5,((seed*3.313)%9)-4,((seed*2.377)%7)-3);
 m.customProgramCacheKey=()=>low?'atelier-pattern-lite-5':'atelier-pattern-5';
 m.onBeforeCompile=s=>{
  Object.assign(s.uniforms,{atelierA:{value:new T.Color(pal[0])},atelierB:{value:new T.Color(pal[1])},atelierC:{value:new T.Color(pal[2])},atelierParams:{value:new T.Vector4(mark,depth,bump,mode)},atelierShift:{value:off}});
  s.vertexShader='varying vec3 vAtelier;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvAtelier=position;');
  s.fragmentShader=shader+'\n'+s.fragmentShader.replace('#include <color_fragment>',String.raw`
#include <color_fragment>
vec3 atGrain=grainAt(vAtelier);
vec3 atBase=mix(atelierA,atelierC,atGrain.y*atelierParams.y);
if(atelierParams.w>1.)atBase=mix(atelierA,atelierB,clamp(atGrain.x*atelierParams.x,0.,1.));
else atBase=mix(atBase,atelierB,clamp(atGrain.x*atelierParams.x,0.,.86));
diffuseColor.rgb *= atBase;
`).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+(atGrain.z-.48)*.060,.07,1.);')
  .replace('#include <normal_fragment_maps>',low?'#include <normal_fragment_maps>':'#include <normal_fragment_maps>\nnormal=reliefAt(normal,-vViewPosition,atGrain.z*atelierParams.z);');
 };
 return m;
}
export function stoneMaterial(id,seed=0,low=false){
 const p=st[id]||st.ivory;
 return patternMaterial({id,pal:p,rough:p[3],mark:p[4]*(id==='black'?1.04:1),depth:p[5],mode:p[6],polish:.71,seed,low,env:id==='black'?1.38:1.19,bump:id==='granite'?.0014:.00052});
}
export function woodMaterial(id,seed=0,low=false){
 const p={
  maple:['#b98650','#dbaf79','#eac17d'],
  walnut:['#371d13','#674229','#946242'],
  trim:['#241109','#492914','#704324'],
  table:['#241409','#412519','#664329'],
  panels:['#130e10','#281a16','#60402b'],
 }[id]||['#3b2418','#926346','#bc997d'];
 return patternMaterial({id,pal:p,rough:id==='panels'?.46:id==='table'?.31:.23,mark:.88,depth:.5,mode:2,polish:id==='panels'?.17:.53,seed,low,env:id==='panels'?.43:.88,bump:.00016});
}
export function lightRoom(){
 // Scene-linear studio panorama, true HDR highlights. No downloaded photo or external requests.
 const width=256,height=128,pixels=new Float32Array(width*height*4),b=new T.Vector3();
 const src=[
  {p:new T.Vector3(-.62,.49,.60).normalize(),u:.25,v:.51,pow:[5.0,3.45,2.10],roll:.12},
  {p:new T.Vector3(.75,.47,-.43).normalize(),u:.12,v:.46,pow:[3.65,4.72,6.9],roll:-.19},
  {p:new T.Vector3(-.07,.93,-.34).normalize(),u:.47,v:.19,pow:[2.91,2.63,2.44],roll:.24},
  {p:new T.Vector3(-.51,.19,-.84).normalize(),u:.14,v:.22,pow:[2.15,1.15,.42],roll:-.11},
  {p:new T.Vector3(.53,.08,.84).normalize(),u:.12,v:.32,pow:[.45,.59,.78],roll:.07},
 ].map(o=>{const u=new T.Vector3().crossVectors(o.p,new T.Vector3(0,1,0)).normalize(),v=new T.Vector3().crossVectors(u,o.p).normalize();return {...o,a:u.clone().multiplyScalar(Math.cos(o.roll)).addScaledVector(v,Math.sin(o.roll)),b:v.clone().multiplyScalar(Math.cos(o.roll)).addScaledVector(u,-Math.sin(o.roll))}});
 for(let y=0;y<height;y++){let el=Math.PI*((y+.5)/height-.5),c=Math.cos(el),s=Math.sin(el);
  for(let x=0;x<width;x++){
   let a=(x+.5)/width*Math.PI*2-Math.PI;b.set(Math.cos(a)*c,s,Math.sin(a)*c);
   let horizon=.07+.06*Math.max(0,s)+.035*Math.cos(a*5.2);
   let R=.105+horizon*1.19,G=.072+horizon*.96,B=.063+horizon*.90;
   for(const o of src){
    let d=b.dot(o.p);if(d<=0)continue;let x=b.dot(o.a)/d,y=b.dot(o.b)/d;
    let soft=(1-T.MathUtils.smoothstep(Math.abs(x),o.u*.76,o.u))*(1-T.MathUtils.smoothstep(Math.abs(y),o.v*.74,o.v));
    R+=soft*o.pow[0];G+=soft*o.pow[1];B+=soft*o.pow[2];
   }
   let i=(y*width+x)*4;pixels[i]=R;pixels[i+1]=G;pixels[i+2]=B;pixels[i+3]=1;
  }
 }
 const tex=new T.DataTexture(pixels,width,height,T.RGBAFormat,T.FloatType);tex.mapping=T.EquirectangularReflectionMapping;tex.colorSpace=T.LinearSRGBColorSpace;tex.needsUpdate=true;return tex;
}


export function lacquerReflection(m,pass){
 const compile=m.onBeforeCompile,key=m.customProgramCacheKey;
 m.customProgramCacheKey=()=>key()+'-mirror-2';
 m.onBeforeCompile=s=>{
  compile(s);
  s.uniforms.lacquerMatrix=pass.matrix;s.uniforms.lacquerView=pass.image;s.uniforms.lacquerOn=pass.active;
  s.vertexShader='uniform mat4 lacquerMatrix; varying vec4 lacquerUV;\n'+s.vertexShader.replace('#include <worldpos_vertex>',String.raw`
#include <worldpos_vertex>
vec4 lacquerP=vec4(transformed,1.);
#ifdef USE_INSTANCING
 lacquerP=instanceMatrix*lacquerP;
#endif
lacquerUV=lacquerMatrix*modelMatrix*lacquerP;
`);
  s.fragmentShader='uniform sampler2D lacquerView; uniform float lacquerOn; varying vec4 lacquerUV;\n'+s.fragmentShader.replace('#include <opaque_fragment>',String.raw`
if(lacquerOn>.5 && lacquerUV.w>0.){
  vec2 luv=lacquerUV.xy/lacquerUV.w*.5+.5;
  vec2 du=vec2(.0032,.0023);vec3 refl=texture2D(lacquerView,luv).rgb*.46;
  refl+=texture2D(lacquerView,luv+du).rgb*.135;
  refl+=texture2D(lacquerView,luv-du).rgb*.135;
  refl+=texture2D(lacquerView,luv+vec2(du.x,-du.y)).rgb*.135;
  refl+=texture2D(lacquerView,luv+vec2(-du.x,du.y)).rgb*.135;
  float edge=smoothstep(.005,.065,min(min(luv.x,luv.y),min(1.-luv.x,1.-luv.y)));
  float angle=1.-clamp(dot(normalize(vViewPosition),normalize(normal)),0.,1.);
  float fres=clamp(.076+.33*angle*angle,.076,.29)*edge;
  outgoingLight=mix(outgoingLight,refl,fres);
}
#include <opaque_fragment>
`);
 };
 return m;
}
