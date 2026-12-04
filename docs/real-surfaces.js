/* Local, real surface meshes. No external scripts or services. */
(function(){
  const vertex=`attribute vec3 aPosition;attribute vec3 aNormal;attribute float aLabel;attribute float aSulc;
uniform float uYaw,uPitch,uScale,uCenter;uniform vec2 uSize;uniform vec3 uShift;varying vec3 vNormal,vWorld;varying float vLabel,vSulc,vDepth;
void main(){vWorld=aPosition;vec3 p=aPosition+uShift; p.z-=uCenter;float a=p.x*cos(uYaw)-p.y*sin(uYaw);float b=p.x*sin(uYaw)+p.y*cos(uYaw);float v=p.z*cos(uPitch)-b*sin(uPitch);float d=b*cos(uPitch)+p.z*sin(uPitch);float s=uScale*min(uSize.x/250.,uSize.y/300.);gl_Position=vec4(2.*a*s/uSize.x,2.*v*s/uSize.y,-d/400.,(560.-d)/560.);vNormal=aNormal;vLabel=aLabel;vSulc=aSulc;vDepth=d;}`;
  const fragment=`precision mediump float;varying vec3 vNormal,vWorld;varying float vLabel,vSulc,vDepth;uniform float uSelected,uVessel,uAlpha,uIsolate;uniform vec4 uPlane;
void main(){if(uIsolate>.5 && abs(vLabel-uSelected)>.4)discard;vec3 n=normalize(vNormal);float light=.35+.65*abs(dot(n,normalize(vec3(-.4,-.7,.8))));vec3 base=vec3(.70,.72,.77);if(uVessel>.5){base=vec3(.84,.88,.94);}else{if(vLabel>.5&&vLabel<1.5)base=vec3(.62,.70,.82);if(vLabel>1.5&&vLabel<2.5)base=vec3(.58,.70,.67);if(vLabel>2.5&&vLabel<3.5)base=vec3(.69,.60,.76);if(vLabel>3.5&&vLabel<4.5)base=vec3(.64,.68,.76);if(vLabel>4.5&&vLabel<5.5)base=vec3(.65,.72,.76);if(vLabel>5.5&&vLabel<6.5)base=vec3(.65,.48,.67);if(vLabel>6.5&&vLabel<7.5)base=vec3(.59,.78,.64);if(vLabel>7.5&&vLabel<8.5)base=vec3(.89,.65,.57);if(vLabel>8.5&&vLabel<9.5)base=vec3(.75,.62,.85);if(vLabel>9.5&&vLabel<10.5)base=vec3(.80,.57,.62);if(vLabel>10.5&&vLabel<13.5)base=vec3(.36,.76,.88);if(uSelected>.5&&abs(vLabel-uSelected)<.4)base=vec3(1.,.70,.37);light*=.80+.20*clamp(.5-vSulc*.25,0.,1.);}if(uVessel<.5 && abs(dot(vec4(vWorld,1.),uPlane))<.8)base=vec3(.22,1.,.87);gl_FragColor=vec4(base*light,uAlpha);}`;
  function decode(base64,Type,factor=1){const b=Uint8Array.from(atob(base64),c=>c.charCodeAt(0));const raw=new Type(b.buffer);return factor===1?raw:Float32Array.from(raw,x=>x/factor);}
  async function load(name){
    const inline=document.getElementById(name+'-mesh-data');
    let chunks;if(inline)chunks=JSON.parse(inline.textContent);else{const response=await fetch('assets/'+name+'-mesh.json');if(!response.ok)throw Error('模型下载失败：HTTP '+response.status);chunks=await response.json();}
    if(!Array.isArray(chunks)||!chunks.length)throw Error('模型数据格式不完整');
    const b=Uint8Array.from(atob(chunks.join('')),c=>c.charCodeAt(0));
    const stream=new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'));
    const data=JSON.parse(await new Response(stream).text());
    return data.parts.map(p=>({positions:decode(p.positions,Int16Array,100),normals:decode(p.normals,Int8Array,127),indices:decode(p.indices,Uint16Array),labels:Float32Array.from(decode(p.labels,Uint8Array)),sulc:decode(p.sulc,Int8Array,40),name:p.name||'',group:p.group||0,hemi:p.hemi||'',center:p.center||[0,0,0]}));
  }
  const ready={brain:load('brain'),vascular:load('vascular')};
  window.createRealSurfaceViewer=function(canvas,kind,state,onDirty){
    const gl=canvas.getContext('webgl',{antialias:true,alpha:true,preserveDrawingBuffer:false});
    const overlay=document.createElement('canvas');overlay.className='surface-overlay';canvas.parentElement.append(overlay);const ctx=overlay.getContext('2d');
    const camera={yaw:kind==='brain'?-1.1:-.15,pitch:.12,scale:kind==='brain'?1.35:1.7,center:kind==='brain'?5:-2};
    const viewer={canvas,kind,camera,w:0,h:0,dirty:true};let meshes=null;
    let program;
    if(gl){
      const shader=(type,source)=>{const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;};
      program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vertex));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fragment));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('WebGL program link failed');
      ready[kind==='brain'?'brain':'vascular'].then(parts=>{meshes=parts.map((p,i)=>{const item={name:p.name,group:p.group,hemi:p.hemi,center:p.center,cortical:kind==='brain'&&i<2,index:i};for(const name of ['positions','normals','indices','labels','sulc']){const value=p[name],b=gl.createBuffer();const target=name==='indices'?gl.ELEMENT_ARRAY_BUFFER:gl.ARRAY_BUFFER;gl.bindBuffer(target,b);gl.bufferData(target,value,gl.STATIC_DRAW);item[name]=b;}item.count=p.indices.length;return item;});viewer.dirty=true;onDirty?.();}).catch(error=>{viewer.error='模型载入失败：'+error.message;viewer.dirty=true;});
    }
    const resize=()=>{const r=canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2);viewer.w=r.width;viewer.h=r.height;canvas.width=overlay.width=Math.round(r.width*dpr);canvas.height=overlay.height=Math.round(r.height*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);viewer.dirty=true;};
    new ResizeObserver(resize).observe(canvas);resize();
    let down=null;
    canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);down={x:e.clientX,y:e.clientY,yaw:camera.yaw,pitch:camera.pitch};});
    canvas.addEventListener('pointermove',e=>{if(!down)return;camera.yaw=down.yaw+(e.clientX-down.x)*.008;camera.pitch=window.AtlasGeometry.clamp(down.pitch+(e.clientY-down.y)*.006,-1.3,1.3);viewer.dirty=true;});
    canvas.addEventListener('pointerup',()=>down=null);canvas.addEventListener('pointercancel',()=>down=null);
    canvas.addEventListener('wheel',e=>{e.preventDefault();camera.scale=window.AtlasGeometry.clamp(camera.scale*Math.exp(-e.deltaY*.001),.5,4);viewer.dirty=true;},{passive:false});
    canvas.addEventListener('dblclick',()=>{Object.assign(camera,{yaw:kind==='brain'?-1.1:-.15,pitch:.12,scale:kind==='brain'?1.35:1.7,center:kind==='brain'?5:-2});viewer.dirty=true;});
    viewer.draw=()=>{
      const {w,h}=viewer;ctx.clearRect(0,0,w,h);ctx.font='13px system-ui';ctx.fillStyle='#a8bfce';
      if(!gl||!meshes||viewer.error){ctx.fillText(viewer.error||(!gl?'浏览器未启用 WebGL，无法显示真实表面。':'正在载入真实三维网格…'),20,h/2);return;}
      gl.viewport(0,0,canvas.width,canvas.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.useProgram(program);
      const u=(name,value)=>gl.uniform1f(gl.getUniformLocation(program,name),value);
      u('uYaw',camera.yaw);u('uPitch',camera.pitch);u('uScale',camera.scale);u('uCenter',camera.center);u('uVessel',kind==='vascular'?1:0);
      const selected=({'额叶':1,'顶叶':2,'颞叶':3,'枕叶':4,'岛叶':5,'小脑':6,'脑干':7,'丘脑':8,'基底节':9,'海马':10,'侧脑室':11,'第三脑室':12,'第四脑室':13,'杏仁核':14})[state.region]||0;
      u('uSelected',selected);
      u('uIsolate',kind==='brain'&&state.isolate&&selected>0?1:0);
      const reference=window.CT_REFERENCE?.planes[state.index];
      gl.uniform4fv(gl.getUniformLocation(program,'uPlane'),reference?.equation||[0,0,1,-window.AtlasGeometry.levelFromIndex(state.index,window.CT_META.count)]);
      gl.uniform2f(gl.getUniformLocation(program,'uSize'),w,h);
      const shiftFor=mesh=>{const gap=state.explode||0;if(kind!=='brain')return[0,0,0];if(mesh.cortical)return[(mesh.index===0?1:-1)*gap,0,0];return[(mesh.hemi==='左'?1:-1)*gap*.18,mesh.group===6?gap*.25:0,mesh.group===6?-gap*.25:0];};
      const drawPart=mesh=>{if(state.isolate&&kind==='brain'&&(mesh.cortical?selected>5:mesh.group!==selected))return;gl.uniform3fv(gl.getUniformLocation(program,'uShift'),shiftFor(mesh));u('uAlpha',kind==='brain'&&mesh.cortical?(state.isolate?1:state.opacity??.25):1);for(const [name,attribute,size] of [['positions','aPosition',3],['normals','aNormal',3],['labels','aLabel',1],['sulc','aSulc',1]]){const loc=gl.getAttribLocation(program,attribute);if(loc<0)continue;gl.bindBuffer(gl.ARRAY_BUFFER,mesh[name]);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,0,0);}gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,mesh.indices);gl.drawElements(gl.TRIANGLES,mesh.count,gl.UNSIGNED_SHORT,0);};
      gl.disable(gl.BLEND);gl.depthMask(true);meshes.filter(m=>!m.cortical).forEach(drawPart);
      gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(Boolean(state.isolate||state.opacity>=.99));meshes.filter(m=>m.cortical).forEach(drawPart);gl.depthMask(true);gl.disable(gl.BLEND);
      const level=window.AtlasGeometry.levelFromIndex(state.index,window.CT_META.count);
      const pp=(kind==='brain'&&reference?reference.corners:[[-78,-100,level],[78,-100,level],[78,100,level],[-78,100,level]]).map(p=>window.AtlasGeometry.project(p,camera,w,h));
      ctx.beginPath();pp.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();ctx.fillStyle='#5edfd51c';ctx.fill();ctx.strokeStyle='#64dfd9b0';ctx.stroke();
      ctx.fillStyle='#9eb5c8';ctx.font='12px system-ui';
      if(kind==='brain'){
        const supported=selected>0;
        ctx.fillStyle=supported?'#ffd180':'#b0c2d0';ctx.fillText(supported?state.region+' · 图谱分区高亮':'当前图谱不含 '+state.region+' 的独立网格；功能见讲解区',18,h-34,w-36);
        const named=meshes.filter(m=>m.group===selected);for(const mesh of named){const shift=shiftFor(mesh),p=mesh.center.map((v,i)=>v+shift[i]),q=window.AtlasGeometry.project(p,camera,w,h);const x=mesh.hemi==='左'?w-16:16,y=Math.max(32,Math.min(h-65,q[1]));ctx.strokeStyle='#ffd18099';ctx.beginPath();ctx.moveTo(q[0],q[1]);ctx.lineTo(x,y);ctx.stroke();ctx.fillStyle='#ffd180';ctx.textAlign=mesh.hemi==='左'?'right':'left';ctx.fillText(mesh.hemi+state.region,x,y-7);ctx.textAlign='left';}
      }else ctx.fillText('真实 TOF-MRA 等值面 · 具体分段名称请看下方独立连接示意',18,h-34,w-36);
      for(const [name,p] of [['L 左',[75,0,0]],['R 右',[-75,0,0]],['A 前',[0,-95,0]],['P 后',[0,100,0]]]){const q=window.AtlasGeometry.project(p,camera,w,h);ctx.fillStyle='#8faabd';ctx.fillText(name,Math.max(8,Math.min(w-35,q[0])),Math.max(15,Math.min(h-60,q[1])));}
    };
    return viewer;
  };
})();
