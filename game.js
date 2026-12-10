import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

const canvas = document.querySelector('#world');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x8ab0c1);
scene.fog = new THREE.Fog(0x8ab0c1, 24, 86);
const camera = new THREE.PerspectiveCamera(75, innerWidth/innerHeight, .1, 180);
camera.position.set(0, 7, 12);
const renderer = new THREE.WebGLRenderer({canvas, antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const hemi = new THREE.HemisphereLight(0xc5e2ee,0x4b4436,1.35); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffe0b0,2.2); sun.position.set(-30,45,25); sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048); sun.shadow.camera.left=-45;sun.shadow.camera.right=45;sun.shadow.camera.top=45;sun.shadow.camera.bottom=-45;scene.add(sun);
const controls = new PointerLockControls(camera,document.body);
const raycaster = new THREE.Raycaster(); raycaster.far=6;
const clock = new THREE.Clock();
const blockGeo = new THREE.BoxGeometry(1,1,1);
const materials = {
 grass: new THREE.MeshStandardMaterial({color:0x628c45,roughness:1}),
 dirt: new THREE.MeshStandardMaterial({color:0x79533b,roughness:1}),
 stone: new THREE.MeshStandardMaterial({color:0x777b78,roughness:1}),
 sand: new THREE.MeshStandardMaterial({color:0xc7b27b,roughness:1}),
 wood: new THREE.MeshStandardMaterial({color:0x795337,roughness:1}),
 leaves: new THREE.MeshStandardMaterial({color:0x3d693d,roughness:1}),
 plank: new THREE.MeshStandardMaterial({color:0xa77a4c,roughness:1}),
 brick: new THREE.MeshStandardMaterial({color:0x8c5141,roughness:1}),
 water: new THREE.MeshStandardMaterial({color:0x3e8fa7,transparent:true,opacity:.72,roughness:.25}),
 bedrock: new THREE.MeshStandardMaterial({color:0x303638,roughness:1})
};
const blockNames = Object.keys(materials);
const blockColors = {grass:'#628c45',dirt:'#79533b',stone:'#777b78',sand:'#c7b27b',wood:'#795337',leaves:'#3d693d',plank:'#a77a4c',brick:'#8c5141',water:'#3e8fa7',bedrock:'#303638'};
const world = new Map(), meshes = new Map(), inventory = {grass:24,dirt:20,stone:12,sand:12,wood:8,leaves:8,plank:0,brick:0,water:0,bedrock:0};
const hotbar = ['grass','dirt','stone','wood','plank','brick','sand','leaves','water'];
let selected=0, mode='survival', health=100, hunger=100, dayTime=9, day=1, gameStarted=false, paused=false, inventoryOpen=false;
const player = {height:1.7, radius:.32, velocity:new THREE.Vector3(), onGround:false, speed:5.3};
const keys={};
const tempVec=new THREE.Vector3();
const toastEl=document.querySelector('#toast');
let toastTimer;
function toast(msg){toastEl.textContent=msg;toastEl.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>toastEl.classList.remove('show'),1800)}
const key=(x,y,z)=>`${x},${y},${z}`;
function hash(x,z){let n=Math.sin(x*127.1+z*311.7)*43758.5453;return n-Math.floor(n)}
function heightAt(x,z){return Math.floor(3+Math.sin(x*.19)*1.5+Math.cos(z*.16)*1.4+Math.sin((x+z)*.11)*1.2)}
function setBlock(x,y,z,type,save=true){
  const k=key(x,y,z); if(world.has(k)){const old=meshes.get(k);if(old){scene.remove(old);old.geometry.dispose();meshes.delete(k)}}
  if(!type){world.delete(k);return}
  world.set(k,type);
  const mesh=new THREE.Mesh(blockGeo,materials[type]||materials.dirt);mesh.position.set(x+.5,y+.5,z+.5);mesh.castShadow=type!=='water';mesh.receiveShadow=true;mesh.userData={x,y,z,type};scene.add(mesh);meshes.set(k,mesh);
}
function generateTree(x,y,z){for(let i=0;i<4;i++)setBlock(x,y+i,z,'wood');for(let dx=-2;dx<=2;dx++)for(let dz=-2;dz<=2;dz++)for(let dy=2;dy<=4;dy++){if(Math.abs(dx)+Math.abs(dz)+(dy===4?1:0)<5&&hash(x+dx,z+dz+dy)>.12&&!world.has(key(x+dx,y+dy,z+dz)))setBlock(x+dx,y+dy,z+dz,'leaves')}}
function generateWorld(){
  for(let x=-24;x<=24;x++)for(let z=-24;z<=24;z++){
    const h=heightAt(x,z);const beach=h<=2;
    for(let y=-2;y<=h;y++){let type=y===-2?'bedrock':y===h?(beach?'sand':'grass'):y>h-3?(beach?'sand':'dirt'):'stone';setBlock(x,y,z,type)}
    if(beach&&h<3){for(let y=h+1;y<=3;y++)setBlock(x,y,z,'water')}
    if(!beach&&hash(x,z)>.965&&Math.abs(x)>3&&Math.abs(z)>3)generateTree(x,h+1,z);
  }
  // a few exposed stone outcrops
  for(let i=0;i<16;i++){const x=Math.floor(hash(i,2)*42-21),z=Math.floor(hash(i,7)*42-21),h=heightAt(x,z);if(Math.abs(x)<4&&Math.abs(z)<4)continue;for(let j=0;j<2+Math.floor(hash(i,9)*3);j++)setBlock(x,h+1+j,z,'stone')}
}
function collides(pos){
  const r=player.radius, feet=pos.y-player.height, head=pos.y;
  for(let x=Math.floor(pos.x-r);x<=Math.floor(pos.x+r);x++)for(let z=Math.floor(pos.z-r);z<=Math.floor(pos.z+r);z++)for(let y=Math.floor(feet);y<=Math.floor(head);y++){
    if(world.has(key(x,y,z))&&world.get(key(x,y,z))!=='water')return true;
  }return false;
}
function groundBelow(pos){const x=Math.floor(pos.x),z=Math.floor(pos.z),y=Math.floor(pos.y-player.height-.08);return world.has(key(x,y,z))&&world.get(key(x,y,z))!=='water'}
function updatePlayer(dt){
  if(!gameStarted||paused||inventoryOpen)return;
  const forward=new THREE.Vector3();camera.getWorldDirection(forward);forward.y=0;forward.normalize();
  const right=new THREE.Vector3().crossVectors(forward,new THREE.Vector3(0,1,0)).negate();
  const wish=new THREE.Vector3();
  if(keys.KeyW)wish.add(forward);if(keys.KeyS)wish.sub(forward);if(keys.KeyD)wish.add(right);if(keys.KeyA)wish.sub(right);
  if(wish.lengthSq())wish.normalize();
  const sprint=keys.ShiftLeft&&hunger>0;const speed=player.speed*(sprint?1.55:1);
  player.velocity.x=wish.x*speed;player.velocity.z=wish.z*speed;
  player.velocity.y-=20*dt;
  if(keys.Space&&player.onGround){player.velocity.y=8.2;player.onGround=false}
  let next=camera.position.clone();next.x+=player.velocity.x*dt;if(!collides(next))camera.position.x=next.x;
  next=camera.position.clone();next.z+=player.velocity.z*dt;if(!collides(next))camera.position.z=next.z;
  next=camera.position.clone();next.y+=player.velocity.y*dt;
  if(!collides(next)){camera.position.y=next.y;player.onGround=false}else{if(player.velocity.y<0)player.onGround=true;player.velocity.y=0}
  if(camera.position.y< -8){camera.position.set(0,8,0);health=Math.max(1,health-20);toast('You were returned to safer ground.')}
  if(sprint&&wish.lengthSq())hunger=Math.max(0,hunger-dt*.45);
  if(mode==='survival'&&hunger<=0)health=Math.max(0,health-dt*.7);
}
function blockTarget(){
  raycaster.setFromCamera(new THREE.Vector2(0,0),camera);
  const hits=raycaster.intersectObjects([...meshes.values()],false);
  return hits.length?hits[0]:null;
}
function mine(){
  if(!gameStarted||paused||inventoryOpen)return;
  const hit=blockTarget();if(!hit)return;
  const o=hit.object.userData;if(o.type==='bedrock'||o.type==='water')return toast('This block cannot be mined.');
  setBlock(o.x,o.y,o.z,null);if(mode==='survival')inventory[o.type]=(inventory[o.type]||0)+1;
  toast(`${o.type.toUpperCase()} COLLECTED`);
  updateUI();
}
function place(){
  if(!gameStarted||paused||inventoryOpen)return;
  const hit=blockTarget();if(!hit)return;
  const n=hit.face.normal;const p=hit.object.userData;
  const x=p.x+Math.round(n.x),y=p.y+Math.round(n.y),z=p.z+Math.round(n.z);
  const type=hotbar[selected];if(world.has(key(x,y,z)))return;
  const playerBox={x:camera.position.x,y:camera.position.y-player.height/2,z:camera.position.z};
  if(Math.abs(x+.5-playerBox.x)<.8&&Math.abs(z+.5-playerBox.z)<.8&&Math.abs(y+.5-playerBox.y)<1.2)return toast('Too close to place.');
  if(mode==='survival'&&(inventory[type]||0)<=0)return toast('Not enough blocks.');
  setBlock(x,y,z,type);if(mode==='survival')inventory[type]--;updateUI();
}
function updateUI(){
  document.querySelector('#mode-label').textContent=mode.toUpperCase();
  document.querySelector('#health-bar').style.width=health+'%';document.querySelector('#health-value').textContent=Math.round(health);
  document.querySelector('#hunger-bar').style.width=hunger+'%';document.querySelector('#hunger-value').textContent=Math.round(hunger);
  document.querySelector('#coords').textContent=`X ${Math.floor(camera.position.x)} · Y ${Math.floor(camera.position.y)} · Z ${Math.floor(camera.position.z)}`;
  document.querySelector('#mode-button').textContent=mode==='survival'?'SWITCH TO CREATIVE':'SWITCH TO SURVIVAL';
  document.querySelector('#objective-text').textContent=mode==='survival'?'Gather, build, and stay alive.':'Shape the world without limits.';
  const hb=document.querySelector('#hotbar');hb.innerHTML='';
  hotbar.forEach((type,i)=>{const el=document.createElement('div');el.className='slot'+(i===selected?' selected':'');el.innerHTML=`<span class="num">${i+1}</span><i class="swatch" style="background:${blockColors[type]}"></i><span class="count">${mode==='creative'?'∞':inventory[type]||0}</span>`;el.onclick=()=>{selected=i;updateUI()};hb.appendChild(el)});
  const grid=document.querySelector('#inventory-grid');grid.innerHTML='';
  blockNames.filter(n=>n!=='bedrock'&&n!=='water').forEach(type=>{const el=document.createElement('button');el.className='inv-item';el.innerHTML=`<i class="swatch" style="background:${blockColors[type]}"></i><span>${type.toUpperCase()} · ${mode==='creative'?'∞':inventory[type]||0}</span>`;el.onclick=()=>{hotbar[selected]=type;inventoryOpen=false;document.querySelector('#inventory-screen').classList.remove('visible');updateUI()};grid.appendChild(el)});
}
function openInventory(){inventoryOpen=true;controls.unlock();document.querySelector('#inventory-screen').classList.add('visible');}
function closeInventory(){inventoryOpen=false;document.querySelector('#inventory-screen').classList.remove('visible');if(gameStarted&&!paused&&!isTouchDevice())controls.lock()}
function saveWorld(){
  const data={blocks:[...world.entries()],inventory,hotbar,selected,mode,health,hunger,position:camera.position.toArray(),dayTime,day};
  try{localStorage.setItem('voxel-frontier-save',JSON.stringify(data));toast('WORLD SAVED TO THIS DEVICE')}catch(e){toast('SAVE FAILED — STORAGE LIMIT')}
}
function loadWorld(){
  try{const raw=localStorage.getItem('voxel-frontier-save');if(!raw)return false;const d=JSON.parse(raw);
    for(const m of meshes.values())scene.remove(m);world.clear();meshes.clear();
    d.blocks.forEach(([k,t])=>{const [x,y,z]=k.split(',').map(Number);setBlock(x,y,z,t)});
    Object.assign(inventory,d.inventory||{});if(d.hotbar)hotbar.splice(0,hotbar.length,...d.hotbar);selected=d.selected||0;mode=d.mode||'survival';health=d.health??100;hunger=d.hunger??100;if(d.position)camera.position.fromArray(d.position);dayTime=d.dayTime??9;day=d.day||1;updateUI();return true;
  }catch(e){console.warn(e);return false}
}
function resetWorld(){for(const m of meshes.values())scene.remove(m);world.clear();meshes.clear();inventory.grass=24;inventory.dirt=20;inventory.stone=12;inventory.sand=12;inventory.wood=8;inventory.leaves=8;inventory.plank=0;inventory.brick=0;hotbar.splice(0,9,'grass','dirt','stone','wood','plank','brick','sand','leaves','water');selected=0;mode='survival';health=100;hunger=100;dayTime=9;day=1;generateWorld();camera.position.set(0,heightAt(0,0)+3,8);localStorage.removeItem('voxel-frontier-save');updateUI();toast('A NEW FRONTIER AWAITS')}
function updateSky(dt){
  dayTime+=dt*.035;if(dayTime>=24){dayTime=0;day++}
  const daylight=Math.max(.12,Math.sin((dayTime/24)*Math.PI*2-Math.PI/2)*.5+.5);
  sun.intensity=.25+daylight*2.1;hemi.intensity=.35+daylight*1.15;
  const sky=new THREE.Color().setHSL(.55,.28,.12+daylight*.42);scene.background=sky;scene.fog.color.copy(sky);
  sun.position.set(Math.cos(dayTime/24*Math.PI*2)*35,Math.max(5,Math.sin(dayTime/24*Math.PI*2)*45),25);
  document.querySelector('#time-label').textContent=`DAY ${day} · ${String(Math.floor(dayTime)).padStart(2,'0')}:${String(Math.floor((dayTime%1)*60)).padStart(2,'0')}`;
}
function animate(){
  requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.05);
  updatePlayer(dt);updateSky(dt);
  const hit=controls.isLocked?blockTarget():null;
  document.querySelector('#target-label').textContent=hit?hit.object.userData.type.toUpperCase():'';
  if(gameStarted&&!paused){document.querySelector('#coords').textContent=`X ${Math.floor(camera.position.x)} · Y ${Math.floor(camera.position.y)} · Z ${Math.floor(camera.position.z)}`}
  renderer.render(scene,camera);
}
generateWorld();camera.position.set(0,heightAt(0,0)+4,8);updateUI();
const isTouchDevice=()=>window.matchMedia('(pointer: coarse)').matches||('ontouchstart' in window);
document.querySelector('#play-button').onclick=()=>{gameStarted=true;document.querySelector('#start-screen').classList.remove('visible');if(!isTouchDevice())controls.lock()};
document.querySelector('#resume-button').onclick=()=>{paused=false;document.querySelector('#pause-screen').classList.remove('visible');if(!isTouchDevice())controls.lock()};
document.querySelector('#save-button').onclick=saveWorld;
document.querySelector('#mode-button').onclick=()=>{mode=mode==='survival'?'creative':'survival';updateUI();toast(` ${mode.toUpperCase()} MODE ENABLED`)};
document.querySelector('#reset-button').onclick=()=>{resetWorld();paused=false;document.querySelector('#pause-screen').classList.remove('visible');if(!isTouchDevice())controls.lock()};
document.querySelector('#inventory-close').onclick=closeInventory;
document.querySelector('#menu-button').onclick=()=>{if(!gameStarted)return;paused=true;controls.unlock();document.querySelector('#pause-screen').classList.add('visible')};
controls.addEventListener('unlock',()=>{if(gameStarted&&!paused&&!inventoryOpen){paused=true;document.querySelector('#pause-screen').classList.add('visible')}});
document.addEventListener('keydown',e=>{
  keys[e.code]=true;
  if(e.code==='Escape'){if(inventoryOpen)closeInventory();else if(gameStarted&&!paused){paused=true;controls.unlock();document.querySelector('#pause-screen').classList.add('visible')}}
  if(e.code==='KeyE'&&gameStarted&&!paused){if(inventoryOpen)closeInventory();else openInventory()}
  if(e.code.startsWith('Digit')){const n=Number(e.code.slice(5));if(n>=1&&n<=9){selected=n-1;updateUI()}}
});
document.addEventListener('keyup',e=>keys[e.code]=false);
document.addEventListener('mousedown',e=>{if(e.button===0)mine();if(e.button===2)place()});
document.addEventListener('contextmenu',e=>e.preventDefault());
document.addEventListener('wheel',e=>{selected=(selected+(e.deltaY>0?1:8))%9;updateUI()},{passive:true});
document.querySelector('#world-label').textContent=loadWorld()?'SAVED FRONTIER':'NEW WORLD';

// Mobile/tablet controls: virtual joystick, drag-to-look and action buttons.
if(isTouchDevice()){document.querySelector('#mobile-controls').style.display='block';}
const movePad=document.querySelector('#move-pad'), moveStick=document.querySelector('#move-stick');
const lookArea=document.querySelector('#look-area');
let movePointer=null, lookPointer=null, moveOrigin={x:0,y:0}, moveVector={x:0,y:0}, lastLook={x:0,y:0};
const setTouchKey=(code,on)=>{keys[code]=on};
movePad.addEventListener('pointerdown',e=>{e.preventDefault();movePointer=e.pointerId;movePad.setPointerCapture(e.pointerId);const r=movePad.getBoundingClientRect();moveOrigin={x:r.left+r.width/2,y:r.top+r.height/2};updateMoveStick(e)});
function updateMoveStick(e){const max=43,dx=e.clientX-moveOrigin.x,dy=e.clientY-moveOrigin.y,len=Math.hypot(dx,dy)||1,k=Math.min(1,max/len);const x=dx*k,y=dy*k;moveVector={x:x/max,y:y/max};moveStick.style.transform=`translate(${x}px,${y}px)`;keys.KeyW=moveVector.y<-.25;keys.KeyS=moveVector.y>.25;keys.KeyA=moveVector.x<-.25;keys.KeyD=moveVector.x>.25}
movePad.addEventListener('pointermove',e=>{if(e.pointerId===movePointer){e.preventDefault();updateMoveStick(e)}});
function releaseMove(e){if(e.pointerId!==movePointer)return;movePointer=null;moveVector={x:0,y:0};moveStick.style.transform='';['KeyW','KeyA','KeyS','KeyD'].forEach(k=>keys[k]=false)}
movePad.addEventListener('pointerup',releaseMove);movePad.addEventListener('pointercancel',releaseMove);
lookArea.addEventListener('pointerdown',e=>{if(!gameStarted||paused)return;lookPointer=e.pointerId;lastLook={x:e.clientX,y:e.clientY};lookArea.setPointerCapture(e.pointerId)});
lookArea.addEventListener('pointermove',e=>{if(e.pointerId!==lookPointer)return;e.preventDefault();const dx=e.clientX-lastLook.x,dy=e.clientY-lastLook.y;lastLook={x:e.clientX,y:e.clientY};camera.rotation.order='YXZ';camera.rotation.y-=dx*.0042;camera.rotation.x-=dy*.0042;camera.rotation.x=Math.max(-Math.PI/2,Math.min(Math.PI/2,camera.rotation.x))});
function releaseLook(e){if(e.pointerId===lookPointer)lookPointer=null}
lookArea.addEventListener('pointerup',releaseLook);lookArea.addEventListener('pointercancel',releaseLook);
function bindHold(id,code){const el=document.querySelector(id);el.addEventListener('pointerdown',e=>{e.preventDefault();setTouchKey(code,true)});['pointerup','pointercancel','pointerleave'].forEach(ev=>el.addEventListener(ev,e=>setTouchKey(code,false)))}
bindHold('#touch-jump','Space');bindHold('#touch-sprint','ShiftLeft');
document.querySelector('#touch-mine').addEventListener('pointerdown',e=>{e.preventDefault();mine()});
document.querySelector('#touch-place').addEventListener('pointerdown',e=>{e.preventDefault();place()});
document.querySelector('#touch-inventory').addEventListener('pointerdown',e=>{e.preventDefault();if(!inventoryOpen)openInventory();else closeInventory()});

window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,2))});
animate();
