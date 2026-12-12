import {registry} from "../lib/sprites.ts";
import fs from "node:fs";
import sharp from "sharp";
import {createHash} from "node:crypto";
const root="assets/external/", out="public/art/";
fs.mkdirSync(out,{recursive:true});
const names={city:"Tilemap/tilemap.png",town:"Tilemap/tilemap.png",characters:"Spritesheet/roguelikeChar_transparent.png",rpg:"Spritesheet/roguelikeSheet_transparent.png"};
for(let i=1;i<=6;i++) names["walker"+i]="zombies/Zombies/"+i+"ZombieSpriteSheet.png";
const files=[],sprites=[],lookup=new Map();
const hash=b=>createHash("sha256").update(b).digest("hex");
function category(pack,x,y){
 if(pack.startsWith("walker"))return "zombies";
 if(pack==="city"){
  if(x>=31 && y>=16 && (y<18 || (y>=20&&y<22)||y>=24))return "vehicles";
  if(x>=31&&y>=10&&y<=13)return "trees";
  if(x>=23&&x<=30&&y>=9&&y<=13)return "commercial awnings";
  if(x<=11&&y>=4&&y<13)return x<8?"industrial walls":"house walls";
  if(y===18&&x>=9&&x<=13)return "storage containers";
  if(x>=32)return y<4?"terrain":y<10?"signs and lights":y<14?"trees":"vehicles";
  if(y<4)return "roofs";
  if(y<=12)return x<12?"walls":x<23?"glass and storefronts":x>=25&&x<31&&y<7?"water":y>=9?"awnings":"street furniture";
  if(y>=24&&x<20)return "grass and terrain";
  if(y>=19&&x<9)return "sidewalks";
  if(y>=19&&x<20)return "roads and intersections";
  if(y>=26)return "storage containers";
  if(x>=24||y>=21)return "doors and windows";
  if(x>=15&&y>=17)return "fences";
  if(x<=11)return "lights and infrastructure";
  return x<17?"storage and debris":"furniture and fencing";
 }
 if(pack==="characters")return x<2?"characters":x<6?"accessories":x<19?"clothing":x<28?"hair":x<41?"equipment":"weapons and tools";
 if(pack==="town")return y<4&&x<8?"terrain and vegetation":y<3?"trees":x>=8?"equipment and props":y<6?"roofs":y<8?"doors and walls":"stonework";
 if(y===2 && x===32)return "appliances";
 if(y>=25)return "interface elements";
 if(x<10)return y<6&&x<5?"water and vegetation":"terrain";
 if(x>=49&&y<9)return "flags and lighting";
 if(x>=40&&y>=12)return x>48?"inventory and props":"shelves and structures";
 if(y>=12)return "walls and roofs";
 if(x>=28&&y<10)return "doors and windows";
 if(y>=9)return "trees and vegetation";
 return "furniture and appliances";
}
for(const [pack,name] of Object.entries(names)){
 const path=pack.startsWith("walker")?name:pack+"/"+name;
 const zombie=pack.startsWith("walker");
 const {data,info}=await sharp(root+path).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 const {width,height}=info;
 fs.copyFileSync(root+path,out+pack+".png");
 const cols=zombie?3:Math.floor((width+1)/17), rows=zombie?4:Math.floor((height+1)/17);
 for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
  const left=zombie?[0,46,92][x]:17*x, top=zombie?36*y:17*y,w=zombie?(x?32:33):16,h=zombie?36:16;
  const pixels=Buffer.concat(Array.from({length:h},(_,j)=>data.subarray(((top+j)*width+left)*4,((top+j)*width+left+w)*4)));
  const alpha=pixels.filter((_,i)=>i%4===3);
  if(!alpha.some(Boolean))continue;
  const group=category(pack,x,y);
  const layer=zombie||pack==="characters"?"actor":/terrain|roads|sidewalk|grass|water/.test(group)?"ground":/interface|inventory/.test(group)?"UI":/roof/.test(group)?"roof":"object";
  const id=pack+"."+group.replaceAll(" ","-")+"."+x+"-"+y;
  sprites.push({id,pack,group,layer,path,x:left,y:top,w,h,transparent:alpha.some(a=>a<255),frame:zombie?["south","east","north","west"][y]+" "+x:undefined});
  lookup.set(pack+hash(pixels),id);
 }
}
for(const f of fs.readdirSync(root,{recursive:true}).sort()){
 const path=f.replaceAll("\\","/");
 if(!path.endsWith(".png")||path.includes("__MACOSX"))continue;
 const {data,info}=await sharp(root+path).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 const {width,height}=info;
 const pack=path.split("/")[0],sha=hash(data);
 const index=Number(path.slice(-8,-4)),cols=pack==="city"?37:12;
 const nominal=path.includes("Tiles/")?sprites.find(s=>s.pack===pack&&s.x===index%cols*17&&s.y===Math.floor(index/cols)*17):undefined;
 files.push({path,width,height,group:nominal?.group,sheetMatch:nominal?(lookup.has(pack+sha)?"matching pixels":"separate export"):undefined,transparent:data.some((v,i)=>i%4===3&&v<255),sha,sprite:nominal?.id??lookup.get(pack+sha),role:path.includes("Tiles/")?"tile":/Sample|Preview/.test(path)?"example":/magenta/.test(path)?"color key":/packed/.test(path)?"packed 16px":pack==="zombies"&&width<40?"animation extra":"sheet"});
}
for(const [alias,[pack,x,y,w,h]] of Object.entries(registry)){
 const item=sprites.find(s=>s.pack===pack&&s.x===x&&s.y===y);
 if(!item)throw new Error(alias+" missing");
 (item.aliases??=[]).push({alias,w,h});
}
fs.writeFileSync("assets/catalog.json",JSON.stringify({files,sprites}));
console.log(files.length,"images",sprites.length,"nonempty frames",files.filter(f=>f.role==="tile"&&!f.sprite).length,"unmatched individual tiles");
fs.writeFileSync("assets/catalog.html",`<!doctype html><meta charset=utf-8><title>Haven art library</title>
<style>body{background:#202329;color:#f7daa6;font:14px monospace}header{position:sticky;top:0;background:#202329;padding:12px}input,button{padding:9px}main{display:grid;grid-template-columns:repeat(auto-fill,minmax(158px,1fr));gap:8px}article{background:#303640;padding:10px;overflow-wrap:anywhere}canvas,img{display:block;image-rendering:pixelated;background:#555866;margin:8px auto;max-width:100%}a{color:white}</style>
<header>HAVEN / CC0 <input placeholder="Filter pack, category, layer"> <button>Toggle sheets and source files</button> <span></span></header><main></main>
<script>const data=${JSON.stringify({files,sprites})}, input=document.querySelector('input'), main=document.querySelector('main'),cache={};let sources=false;
function draw(){main.replaceChildren();let n=0;for(const item of (sources?data.files:data.sprites)){if(!JSON.stringify(item).toLowerCase().includes(input.value.toLowerCase()))continue;n++;
const a=document.createElement('article'),url='external/'+item.path;
a.innerHTML='<a href="'+url+'">'+(item.id||item.path)+'</a><br>'+(item.layer||item.role)+' / '+(item.transparent?'alpha':'opaque')+'<br>'+(item.frame||'')+(item.aliases||[]).map(a=>' '+a.alias+' '+a.w+'x'+a.h).join('');
if(sources){a.innerHTML+='<img loading=lazy src="'+url+'">'+item.width+' x '+item.height+' '+(item.sprite||'')}
else{const c=document.createElement('canvas');c.width=item.w;c.height=item.h;c.style.width=item.w*4+'px';a.append(c);a.append([item.x,item.y,item.w,item.h].join(', '));if(!cache[url]){const im=new Image();im.src=url;cache[url]=im.decode().then(()=>im)}cache[url].then(im=>c.getContext('2d').drawImage(im,item.x,item.y,item.w,item.h,0,0,item.w,item.h))}
main.append(a)}document.querySelector('span').textContent=n+' results'}
input.oninput=draw;document.querySelector('button').onclick=()=>{sources=!sources;draw()};draw()</script>`);
