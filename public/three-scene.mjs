import * as THREE from './vendor/three.module.js';

const host=document.querySelector('#board');
let renderer=null;
try{renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});}catch(error){console.warn('WebGL unavailable; using accessible CSS chessboard fallback.',error)}
if(renderer){renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.domElement.className='chess-canvas';renderer.domElement.style.removeProperty('display');renderer.domElement.setAttribute('aria-label','Объёмная шахматная доска. Нажмите на фигуру, затем на поле хода.');host.append(renderer.domElement);}
const scene=new THREE.Scene();scene.background=new THREE.Color('#111b15');
const camera=new THREE.PerspectiveCamera(35,1,.1,100);camera.position.set(0,11,13);camera.lookAt(0,0,0);
scene.add(new THREE.HemisphereLight(0xdce8d0,0x342719,2.0));
const key=new THREE.DirectionalLight(0xffe1ad,3.1);key.position.set(-5,10,7);key.castShadow=true;key.shadow.mapSize.set(1024,1024);scene.add(key);
const fill=new THREE.DirectionalLight(0x9fb7cf,1.1);fill.position.set(6,6,-4);scene.add(fill);
const boardGroup=new THREE.Group();scene.add(boardGroup);const pieces=new THREE.Group();scene.add(pieces);
const tileGeo=new THREE.BoxGeometry(1,.18,1);const lightMat=new THREE.MeshStandardMaterial({color:0x9aa575,roughness:.83});const darkMat=new THREE.MeshStandardMaterial({color:0x445b3d,roughness:.88});
for(let r=0;r<8;r++)for(let f=0;f<8;f++){const tile=new THREE.Mesh(tileGeo,((r+f)%2)?darkMat:lightMat);tile.position.set(f-3.5,0,r-3.5);tile.receiveShadow=true;tile.userData.square='abcdefgh'[f]+(r+1);boardGroup.add(tile)}
const edge=new THREE.Mesh(new THREE.BoxGeometry(8.45,.32,8.45),new THREE.MeshStandardMaterial({color:0x69583a,metalness:.38,roughness:.45}));edge.position.y=-.22;edge.receiveShadow=true;scene.add(edge);
const floor=new THREE.Mesh(new THREE.PlaneGeometry(200,200),new THREE.MeshStandardMaterial({color:0x18251a,roughness:1}));floor.rotation.x=-Math.PI/2;floor.position.y=-.4;floor.receiveShadow=true;scene.add(floor);
const ray=new THREE.Raycaster(),pointer=new THREE.Vector2();let onSquare=()=>{};
if(renderer)renderer.domElement.addEventListener('pointerdown',e=>{const rect=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-rect.left)/rect.width*2-1,-((e.clientY-rect.top)/rect.height)*2+1);ray.setFromCamera(pointer,camera);const hit=ray.intersectObjects(boardGroup.children,false)[0];if(hit?.object.userData.square)onSquare(hit.object.userData.square)});
function resize(){if(!renderer)return;const b=renderer.domElement.getBoundingClientRect();if(!b.width||!b.height)return;renderer.setSize(b.width,b.height,false);camera.aspect=b.width/b.height;camera.updateProjectionMatrix();renderer.render(scene,camera)}
if(renderer)new ResizeObserver(resize).observe(host);
function limb(group,geo,mat,pos,scale){const m=new THREE.Mesh(geo,mat);m.position.set(...pos);m.scale.set(...scale);m.castShadow=true;m.receiveShadow=true;group.add(m);return m}
const sphere=new THREE.SphereGeometry(1,18,14),cylinder=new THREE.CylinderGeometry(1,1,1,20),torsoGeo=new THREE.CapsuleGeometry(.22,.58,5,12);
function makeFigure(p){const group=new THREE.Group();const bronze=p.color==='b';const material=new THREE.MeshStandardMaterial({color:bronze?0x8c633b:0xe5dcc2,metalness:bronze?.72:.12,roughness:bronze?.3:.32});const dark=new THREE.MeshStandardMaterial({color:bronze?0x55402c:0xc2b58e,metalness:.35,roughness:.4});
// Miniature classical, non-erotic nude statuette: anatomical silhouette is stylized and modest.
limb(group,cylinder,dark,[0,.11,0],[.36,.11,.36]);limb(group,cylinder,material,[0,.23,0],[.26,.14,.26]);
limb(group,torsoGeo,material,[0,.72,0],[p.type==='p'?.77:.88,1,p.type==='p'?.78:.88]);
limb(group,sphere,material,[0,1.31,0],[.22,.25,.22]);
for(const side of [-1,1]){limb(group,cylinder,material,[side*.13,.30,0],[.105,.34,.11]);limb(group,sphere,material,[side*.13,.47,0],[.1,.13,.1]);limb(group,cylinder,material,[side*.28,.82,0],[.075,.38,.075]);limb(group,sphere,material,[side*.28,.61,0],[.08,.09,.08]);}
if(p.type==='k'||p.type==='q'){limb(group,cylinder,dark,[0,1.61,0],[.27,.08,.27]);limb(group,sphere,material,[0,1.83,0],[p.type==='k'?.2:.29,.22,p.type==='k'?.2:.29]);if(p.type==='k')limb(group,cylinder,material,[0,2.05,0],[.06,.25,.06]);}
if(p.type==='r'){limb(group,cylinder,dark,[0,1.59,0],[.26,.12,.26]);limb(group,cylinder,material,[0,1.79,0],[.19,.3,.19]);}
if(p.type==='b'){limb(group,cylinder,dark,[0,1.6,0],[.24,.1,.24]);limb(group,sphere,material,[0,1.83,0],[.14,.26,.14]);}
if(p.type==='n'){limb(group,sphere,material,[0,1.53,.04],[.22,.17,.28]);limb(group,cylinder,material,[0,1.7,.12],[.09,.3,.09]);}
if(p.type==='p'){limb(group,sphere,material,[0,1.58,0],[.18,.15,.18]);}
group.position.set('abcdefgh'.indexOf(p.square[0])-3.5,.12,Number(p.square[1])-4.5);group.userData.square=p.square;pieces.add(group)}
export function renderChess(position,{selected=null,targets=[],last=null,flipped=false,onSelect=()=>{}}={}){if(!renderer)return;if(renderer.domElement.parentElement!==host)host.append(renderer.domElement);onSquare=onSelect;while(pieces.children.length)pieces.remove(pieces.children[0]);
for(let r=0;r<8;r++)for(let f=0;f<8;f++){let obj=boardGroup.children[r*8+f],sq='abcdefgh'[f]+(r+1);obj.material=(r+f)%2?darkMat:lightMat;if(sq===selected)obj.material=new THREE.MeshStandardMaterial({color:0xd5ac61,roughness:.45});else if(targets.includes(sq))obj.material=new THREE.MeshStandardMaterial({color:0xb5a46c,roughness:.6});else if(last?.includes(sq))obj.material=new THREE.MeshStandardMaterial({color:0x88714c,roughness:.65})}
for(let r=1;r<=8;r++)for(let f=0;f<8;f++){const p=position['abcdefgh'[f]+r];if(p)makeFigure({...p,square:'abcdefgh'[f]+r})}
camera.position.set(flipped?0:0,11,flipped?-13:13);camera.lookAt(0,0,0);resize();}
export function enable3d(){host.classList.toggle('three-active',!!renderer);host.classList.toggle('fallback-3d',!renderer)}
export function disable3d(){host.classList.remove('three-active','fallback-3d')}
export function dispose3d(){renderer?.dispose()}
