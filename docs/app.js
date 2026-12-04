'use strict';
const D=window.ATLAS_DATA,G=window.AtlasGeometry,M=window.CT_META;
const $=id=>document.getElementById(id);
const palette=['#75b9d4','#a38dd7','#76bba8','#d3ac79'];
const supplies={
 '额叶':'内侧面主要由大脑前动脉（ACA）系统供血；外侧面主要由大脑中动脉（MCA）系统供血。不能把 A1 直接等同于整个额叶。',
 '顶叶':'内侧面主要与 ACA 系统相关；外侧面主要与 MCA 系统相关，后部可涉及 PCA 分支及分水岭区。',
 '颞叶':'外侧面主要由 MCA 分支供血，内下侧面主要与大脑后动脉（PCA）系统相关；部分区域也与脉络膜前动脉有关。',
 '枕叶':'主要由 PCA 系统供血；枕极可有 MCA 侧支参与，个体差异明显。',
 '岛叶':'主要与 MCA 的岛叶段（M2）及其分支相关。',
 '丘脑':'主要由 PCA 和后交通动脉的穿支供血；不同丘脑核群的血供不同。',
 '基底节':'主要涉及 MCA 豆纹穿支、ACA 的 Heubner 返动脉及脉络膜前动脉等，具体核团分布不同。',
 '内囊':'与豆纹穿支、Heubner 返动脉、脉络膜前动脉及部分后循环穿支有关，前肢、膝和后肢血供不同。',
 '海马':'主要由 PCA 海马分支及脉络膜前动脉参与供血。',
 '胼胝体':'大部分与 ACA 胼周动脉系统相关；压部主要与 PCA 后胼周分支相关。',
 '小脑':'由小脑上动脉（SCA）、小脑前下动脉（AICA）和小脑后下动脉（PICA）共同供血；本图未绘出这些分支。',
 '脑干':'中脑主要与 PCA、基底动脉顶端和 SCA 分支有关；脑桥主要由基底动脉及其分支供血；延髓主要与椎动脉、PICA 等分支有关。',
 '侧脑室':'脑室本身是脑脊液腔隙，不按脑实质的动脉供血区归类；其周围结构和脉络丛分别有不同血供。',
 '第三脑室':'属于脑脊液通路；室壁邻近丘脑和下丘脑等结构，不能将脑室腔等同于某条动脉的供血区。',
 '第四脑室':'属于脑脊液通路；其周围脑干和小脑分别涉及椎基底动脉及小脑动脉分支。',
 '杏仁核':'主要涉及脉络膜前动脉及前颞支等，个体间存在差异。'
};
const state={index:76,region:'额叶',vessel:'M1',playing:false,explode:24,opacity:.22,isolate:false,overlay:true};
const imageCache=new Map();let playTimer=null;
function option(select,keys){for(const key of keys){const o=document.createElement('option');o.value=key;o.textContent=key;select.append(o);}}
option($('regionSelect'),Object.keys(D.regions));option($('vesselSelect'),Object.keys(D.vessels));
$('regionSelect').value=state.region;$('vesselSelect').value=state.vessel;$('slice').max=M.count-1;
function sheet(i){
  const num=Math.floor(i/16);
  if(!imageCache.has(num)){
    const im=new Image();im.fetchPriority='high';const entry={image:im,loaded:false,error:false};imageCache.set(num,entry);
    im.onload=()=>{entry.loaded=true;if(Math.floor(state.index/16)===num)drawCT();};
    im.onerror=()=>{entry.error=true;if(Math.floor(state.index/16)===num)drawCT();};
    im.src=`assets/ct-${String(num).padStart(2,'0')}.jpg`;
  }
  return imageCache.get(num);
}
function drawCT(){
  const entry=sheet(state.index),canvas=$('ct'),ctx=canvas.getContext('2d');
  canvas.width=M.width;canvas.height=M.height;
  ctx.fillStyle='#000';ctx.fillRect(0,0,canvas.width,canvas.height);
  $('loading').hidden=entry.loaded;
  if(entry.error){$('loading').textContent='切片载入失败，请刷新页面或检查 assets 文件夹。';return;}
  if(!entry.loaded){$('loading').textContent='正在载入内置 CT…';return;}
  const slot=state.index%16;
  ctx.drawImage(entry.image,(slot%4)*M.width,Math.floor(slot/4)*M.height,M.width,M.height,0,0,M.width,M.height);
  const ref=window.CT_REFERENCE;
  if(ref&&state.overlay){
    const overlay=new ImageData(M.width,M.height),start=state.index*M.width*M.height;
    for(let i=0;i<M.width*M.height;i++){const code=ref.codes[start+i];if(code&&ref.groups[code]===state.region){const edge=i%M.width===0||i<M.width||ref.codes[start+i-1]!==code||ref.codes[start+i-M.width]!==code;overlay.data.set(edge?[94,240,208,210]:[242,185,102,65],i*4);}}
    const layer=document.createElement('canvas');layer.width=M.width;layer.height=M.height;layer.getContext('2d').putImageData(overlay,0,0);ctx.drawImage(layer,0,0);
  }
}
function stroke(ctx,points,color,width=1){ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineJoin='round';ctx.lineCap='round';ctx.stroke();}
function polygon(ctx,points,fill,edge){ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();ctx.fillStyle=fill;ctx.fill();if(edge){ctx.strokeStyle=edge;ctx.lineWidth=.6;ctx.stroke();}}
function hexAlpha(hex,alpha){return hex+Math.round(G.clamp(alpha,0,1)*255).toString(16).padStart(2,'0');}
function ellipsoidMesh(c,r,color,opacity){
  const faces=[],nu=26,nv=16;
  function p(i,j){const u=i/nu*Math.PI*2,v=j/nv*Math.PI;return[c[0]+r[0]*Math.cos(u)*Math.sin(v),c[1]+r[1]*Math.sin(u)*Math.sin(v),c[2]+r[2]*Math.cos(v)];}
  for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){
    const pts=[p(i,j),p(i+1,j),p(i+1,j+1),p(i,j+1)];
    const light=.55+.4*Math.max(0,Math.cos(i/nu*2*Math.PI-.6)*Math.sin(j/nv*Math.PI));
    const rgb=[1,3,5].map(k=>Math.round(parseInt(color.slice(k,k+2),16)*light));
    faces.push({pts,fill:`rgba(${rgb.join(',')},${opacity})`});
  }
  return faces;
}
const vesselPaths=[];
for(const [name,[pts]] of Object.entries(D.vessels))for(const sign of ['BA 基底动脉','ACom 前交通动脉'].includes(name)?[0]:[1,-1]){
  const p=pts.map(a=>[a[0]*(sign===0?1:sign),a[1],a[2]]);
  vesselPaths.push({name,sign,points:G.smooth(p),color:sign===-1?'#64adff':sign===1?'#be9aff':'#66d9cb'});
}
function label(ctx,anchor,text,color,w,h,side,targetY){
  const y=G.clamp(targetY??anchor[1]+(side>0?-30:24),35,h-35),endX=side>0?w-20:20;
  const textWidth=ctx.measureText(text).width;
  const maxWidth=w*.48,fitWidth=Math.min(textWidth,maxWidth);
  const x=side>0?endX-fitWidth:endX;
  stroke(ctx,[anchor,[side>0?x-8:x+fitWidth+8,y-5]],hexAlpha(color,.8),1);
  ctx.fillStyle=color;ctx.beginPath();ctx.arc(anchor[0],anchor[1],3,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#07131fe8';ctx.fillRect(x-6,y-21,fitWidth+12,27);
  ctx.fillStyle=color;ctx.fillText(text,x,y-3,maxWidth);
}
const viewers=[];
function createViewer(id,kind){
  const canvas=$(id),ctx=canvas.getContext('2d');
  const camera={yaw:kind==='brain'?-.48:-.16,pitch:.12,scale:kind==='brain'?1.25:1,center:kind==='brain'?5:-45};
  const viewer={canvas,kind,camera,w:0,h:0,dirty:true};viewers.push(viewer);
  const resize=()=>{const rect=canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2);viewer.w=rect.width;viewer.h=rect.height;canvas.width=Math.round(rect.width*dpr);canvas.height=Math.round(rect.height*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);viewer.dirty=true;};
  new ResizeObserver(resize).observe(canvas);resize();
  let start=null;
  canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);start={x:e.clientX,y:e.clientY,yaw:camera.yaw,pitch:camera.pitch};});
  canvas.addEventListener('pointermove',e=>{if(!start)return;camera.yaw=start.yaw+(e.clientX-start.x)*.008;camera.pitch=G.clamp(start.pitch+(e.clientY-start.y)*.006,-1.2,1.2);viewer.dirty=true;});
  canvas.addEventListener('pointerup',()=>start=null);canvas.addEventListener('pointercancel',()=>start=null);
  canvas.addEventListener('wheel',e=>{e.preventDefault();camera.scale=G.clamp(camera.scale*Math.exp(-e.deltaY*.001),.5,2.8);viewer.dirty=true;},{passive:false});
  canvas.addEventListener('dblclick',()=>{resetCamera(viewer);});
  viewer.draw=()=>renderViewer(viewer,ctx);
  return viewer;
}
function resetCamera(v){Object.assign(v.camera,{yaw:v.kind==='brain'?-1.1:-.16,pitch:.12,scale:v.kind==='brain'?1.35:v.kind==='vascular'?1.7:1,center:v.kind==='brain'?5:v.kind==='vascular'?-2:-45});v.dirty=true;}
function renderViewer(viewer,ctx){
  const {w,h,camera,kind}=viewer;if(!w||!h)return;
  ctx.clearRect(0,0,w,h);ctx.font='500 14px system-ui,"Microsoft YaHei",sans-serif';
  const project=p=>G.project(p,camera,w,h),jobs=[];
  const level=G.levelFromIndex(state.index,M.count);
  if(kind==='brain'){
    const deep=!['额叶','顶叶','颞叶','枕叶'].includes(state.region);
    for(const [name,[c,r]] of Object.entries(D.regions)){
      if(!['额叶','顶叶','颞叶','枕叶','小脑','脑干',state.region].includes(name))continue;
      const selected=name===state.region;
      const idx=Object.keys(D.regions).indexOf(name);
      for(const face of ellipsoidMesh(c,r,selected?'#ffd180':palette[idx%4],selected?.92:deep?.06:.24)){
        const p=face.pts.map(project);jobs.push({depth:p.reduce((a,b)=>a+b[2],0)/p.length,draw:()=>polygon(ctx,p,face.fill)});
      }
    }
  }else{
    // Faint brain outline provides context without concealing deep arteries.
    for(const z of [-50,-20,10,40,65]){const s=G.section([0,0,8],[74,92,75],z);if(!s)continue;const points=Array.from({length:61},(_,i)=>project([s[0]+s[2]*Math.cos(i/60*Math.PI*2),s[1]+s[3]*Math.sin(i/60*Math.PI*2),z]));stroke(ctx,points,'#38546a77',.8);}
    for(const path of vesselPaths){
      const selected=path.name===state.vessel;
      for(let i=1;i<path.points.length;i++){
        const a=project(path.points[i-1]),b=project(path.points[i]);
        const width=(selected?8:4.6)*(a[3]+b[3])/2;
        jobs.push({depth:(a[2]+b[2])/2,draw:()=>{
          stroke(ctx,[a,b],hexAlpha(path.color,selected?1:.5),width);
          if(selected)stroke(ctx,[[a[0]-.5,a[1]-.5],[b[0]-.5,b[1]-.5]],'#e4eeff88',Math.max(1,width*.2));
        }});
      }
    }
  }
  const pp=[[-83,-95,level],[83,-95,level],[83,95,level],[-83,95,level]].map(project);
  jobs.push({depth:pp.reduce((a,b)=>a+b[2],0)/4,draw:()=>polygon(ctx,pp,'#5dd9dc17','#69d9e58c')});
  jobs.sort((a,b)=>a.depth-b.depth).forEach(job=>job.draw());
  // The indicator remains visible through translucent schematic surfaces.
  stroke(ctx,[...pp,pp[0]],'#6be4df66',1);
  if(kind==='vessels'){
    const labels=[];
    for(const path of vesselPaths.filter(p=>p.name===state.vessel||p.name.startsWith('ACom')||p.name.startsWith('PCom'))){
      const mid=path.points[Math.floor(path.points.length*.55)];
      const a=project(mid),side=path.sign===1?1:-1;
      labels.push({a,side,text:(path.sign===0?'':path.sign===1?'左侧 ':'右侧 ')+path.name,color:path.color});
    }
    for(const side of [-1,1]){let last=20;for(const item of labels.filter(l=>l.side===side).sort((a,b)=>a.a[1]-b.a[1])){const y=G.clamp(Math.max(last+34,item.a[1]-20),35,h-35);label(ctx,item.a,item.text,item.color,w,h,side,y);last=y;}}
  }else{
    const [c,r]=D.regions[state.region];
    label(ctx,project([c[0]+r[0]*.6,c[1],c[2]]),state.region,'#ffd180',w,h,1);
    ctx.fillStyle='#7995a8';ctx.font='12px system-ui';ctx.fillText('脑区边界仅为几何概念示意',18,h-35);
  }
  const axes=[['L 左',[88,0,kind==='brain'?0:-55]],['R 右',[-88,0,kind==='brain'?0:-55]],['A 前',[0,-100,0]],['P 后',[0,100,0]]];
  ctx.font='11px system-ui';ctx.fillStyle='#7f9aac';for(const [name,p] of axes){const q=project(p);ctx.fillText(name,G.clamp(q[0],8,w-35),G.clamp(q[1],15,h-20));}
}
viewers.push(window.createRealSurfaceViewer($('brain'),'brain',state));
viewers.push(window.createRealSurfaceViewer($('vessels'),'vascular',state));
createViewer('schematic','vessels');
function animate(){for(const viewer of viewers)if(viewer.dirty){viewer.draw();viewer.dirty=false;}requestAnimationFrame(animate);}requestAnimationFrame(animate);
function details(){
  $('regionTitle').textContent=state.region;$('regionText').textContent=D.regions[state.region][2];$('supplyText').textContent=supplies[state.region];
  $('vesselTitle').textContent=state.vessel;$('vesselText').textContent=D.vessels[state.vessel][1];
  drawCT();
}
function update(){
  $('slice').value=state.index;
  $('sliceCounter').textContent=`${state.index+1} / ${M.count}`;
  $('progressOutput').textContent=`${state.index+1} / ${M.count} 层 · ${Math.round(state.index/(M.count-1)*100)}%`;
  $('levelText').textContent=`样本 z = ${M.zRAS[state.index].toFixed(1)} mm`;
  const level=G.levelFromIndex(state.index,M.count),hits=[];
  for(const [name,[points]] of Object.entries(D.vessels))if(G.crossings(G.smooth(points),level).length)hits.push(name);
  const regionHits=[]; // Intersections here refer only to the independent named vessel diagram.
  $('intersections').replaceChildren();
  for(const name of [...hits,...regionHits]){const b=document.createElement('button');b.textContent=name;b.addEventListener('click',()=>{if(name in D.vessels){state.vessel=name;$('vesselSelect').value=name;}else{state.region=name;$('regionSelect').value=name;}details();viewers.forEach(v=>v.dirty=true);});$('intersections').append(b);}
  if(!hits.length&&!regionHits.length)$('intersections').textContent='当前未经过已绘制的结构。';
  drawCT();viewers.forEach(v=>v.dirty=true);
  const ref=window.CT_REFERENCE;$('ctRegions').textContent=ref?(ref.counts[state.index].join(' · ')||'该层面无图谱覆盖；图谱不覆盖完整颈部。'):'图谱参考定位载入中…';
  // Preload adjacent sheets only; total embedded preview is approximately 1.1 MB.
  if(state.index>0)sheet(state.index-1);if(state.index<M.count-1)sheet(state.index+1);
}
function setIndex(i){state.index=G.clamp(Math.round(i),0,M.count-1);update();}
function stop(){clearInterval(playTimer);state.playing=false;$('play').textContent='播放';$('play').setAttribute('aria-label','自动逐层播放');}
$('slice').addEventListener('input',e=>{stop();setIndex(Number(e.target.value));});
$('previous').addEventListener('click',()=>{stop();setIndex(state.index-1);});$('next').addEventListener('click',()=>{stop();setIndex(state.index+1);});
$('ctStage').addEventListener('wheel',e=>{if(!e.shiftKey)return;e.preventDefault();stop();setIndex(state.index+(e.deltaY>0?1:-1));},{passive:false});
$('play').addEventListener('click',()=>{if(state.playing){stop();return;}state.playing=true;$('play').textContent='暂停';$('play').setAttribute('aria-label','暂停逐层播放');if(state.index===M.count-1)setIndex(0);playTimer=setInterval(()=>{if(state.index>=M.count-1){stop();return;}setIndex(state.index+1);},180);});
$('regionSelect').addEventListener('change',e=>{state.region=e.target.value;details();viewers.forEach(v=>v.dirty=true);});
$('explode').addEventListener('input',e=>{state.explode=Number(e.target.value);viewers.forEach(v=>v.dirty=true);});
$('opacity').addEventListener('input',e=>{state.opacity=Number(e.target.value)/100;viewers.forEach(v=>v.dirty=true);});
$('isolate').addEventListener('change',e=>{state.isolate=e.target.checked;viewers.forEach(v=>v.dirty=true);});
$('showOverlay').addEventListener('change',e=>{state.overlay=e.target.checked;drawCT();});
$('ct').addEventListener('pointermove',e=>{const ref=window.CT_REFERENCE;if(!ref)return;const rect=e.target.getBoundingClientRect(),x=Math.floor((e.clientX-rect.left)/rect.width*M.width),y=Math.floor((e.clientY-rect.top)/rect.height*M.height);if(x<0||y<0||x>=M.width||y>=M.height)return;const code=ref.codes[state.index*M.width*M.height+y*M.width+x];$('ctHover').textContent=code?'参考图谱：'+ref.names[code]+'（未经专业验证）':'此点无图谱参考标注';});
$('ct').addEventListener('click',e=>{const ref=window.CT_REFERENCE;if(!ref)return;const rect=e.target.getBoundingClientRect(),x=Math.floor((e.clientX-rect.left)/rect.width*M.width),y=Math.floor((e.clientY-rect.top)/rect.height*M.height);if(x<0||y<0||x>=M.width||y>=M.height)return;const code=ref.codes[state.index*M.width*M.height+y*M.width+x],name=ref.groups[code];if(name&&name in D.regions){state.region=name;$('regionSelect').value=name;details();viewers.forEach(v=>v.dirty=true);}});
$('focusRegion').addEventListener('click',()=>{state.isolate=true;$('isolate').checked=true;const b=window.INTERNAL_BOUNDS?.[state.region];const v=viewers.find(v=>v.kind==='brain');if(b){const lo=[0,1,2].map(i=>Math.min(...b.map(a=>a[0][i]))),hi=[0,1,2].map(i=>Math.max(...b.map(a=>a[1][i])));v.camera.center=(lo[2]+hi[2])/2;v.camera.scale=G.clamp(150/Math.max(...hi.map((x,i)=>x-lo[i])),1.2,3.8);}else{v.camera.center=5;v.camera.scale=1.35;}v.dirty=true;});
$('vesselSelect').addEventListener('change',e=>{state.vessel=e.target.value;details();viewers.forEach(v=>v.dirty=true);});
$('jumpRegion').addEventListener('click',()=>{stop();const b=window.INTERNAL_BOUNDS?.[state.region];const p=b?[0,1,2].map(i=>b.reduce((s,a)=>s+(a[0][i]+a[1][i])/2,0)/b.length):D.regions[state.region][0];const ref=window.CT_REFERENCE;if(ref){const distances=ref.planes.map(a=>Math.abs(a.equation[0]*p[0]+a.equation[1]*p[1]+a.equation[2]*p[2]+a.equation[3]));setIndex(distances.indexOf(Math.min(...distances)));}else setIndex(G.indexFromLevel(p[2],M.count));});
$('jumpVessel').addEventListener('click',()=>{stop();const pts=D.vessels[state.vessel][0];setIndex(G.indexFromLevel(pts.reduce((s,p)=>s+p[2],0)/pts.length,M.count));});
$('reset').addEventListener('click',()=>viewers.forEach(resetCamera));
document.addEventListener('keydown',e=>{if(['INPUT','SELECT','TEXTAREA','BUTTON'].includes(e.target.tagName))return;if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();stop();setIndex(state.index+(e.key==='ArrowRight'?1:-1));}});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
const table=document.createElement('table'),head=document.createElement('tr');
for(const title of ['脑区','主要功能']){const cell=document.createElement('th');cell.textContent=title;head.append(cell);}table.append(head);
for(const [name,item] of Object.entries(D.regions)){const row=document.createElement('tr');for(const value of [name,item[2]]){const cell=document.createElement('td');cell.textContent=value;row.append(cell);}table.append(row);}$('regionTable').append(table);
window.CT_REFERENCE_READY.then(()=>{details();update();}).catch(e=>{$('ctRegions').textContent='参考图谱载入失败：'+e.message;});
details();update();
window.ATLAS_APP={state,setIndex,viewers};
