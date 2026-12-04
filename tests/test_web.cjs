const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const G=require('../docs/geometry.js');
assert.deepEqual(G.crossings([[0,0,-2],[4,6,2]],0),[[2,3,0]]);
assert.deepEqual(G.crossings([[0,0,-2],[4,6,2]],4),[]);
assert.equal(G.section([0,0,0],[10,20,30],31),null);
assert.deepEqual(G.section([0,0,0],[10,20,30],0),[0,0,10,20]);
for(let i=0;i<128;i++)assert.equal(G.indexFromLevel(G.levelFromIndex(i,128),128),i);
const pts=G.smooth([[1,2,3],[4,5,6],[7,8,9]]);
assert.deepEqual(pts[0],[1,2,3]);assert.deepEqual(pts.at(-1),[7,8,9]);
for(const p of pts)assert.ok(p.every(Number.isFinite));
const projected=G.project([0,0,0],{center:0,yaw:0,pitch:0,scale:1},400,400);
assert.deepEqual(projected.slice(0,2),[200,200]);
const root=path.resolve(__dirname,'../docs');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const script=fs.readFileSync(path.join(root,'app.js'),'utf8');
const ids=new Set([...html.matchAll(/id="([^"]+)"/g)].map(m=>m[1]));
for(const [,id] of script.matchAll(/\$\('([^']+)'\)/g))assert.ok(ids.has(id),`Missing element ${id}`);
const sandbox={window:{}};vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(root,'assets/ct-meta.js'),'utf8'),sandbox);
const m=sandbox.window.CT_META;
assert.equal(m.count,m.zRAS.length);assert.ok(m.zRAS.every((z,i)=>!i||z>m.zRAS[i-1]));
for(let i=0;i<Math.ceil(m.count/16);i++)assert.ok(fs.statSync(path.join(root,`assets/ct-${String(i).padStart(2,'0')}.jpg`)).size>1000);
assert.equal((html.match(/<section class="panel /g)||[]).length,4);
for(const [,src] of html.matchAll(/<script[^>]+src="([^"]+)"/g))assert.ok(fs.existsSync(path.join(root,src)),`Missing script ${src}`);
for(const name of ['brain','vascular']){
  const packed=JSON.parse(fs.readFileSync(path.join(root,'assets',name+'-mesh.json'),'utf8'));
  const data=JSON.parse(require('node:zlib').gunzipSync(Buffer.from(packed.join(''),'base64')).toString());
  for(const p of data.parts){
    assert.ok(p.vertices>(p.group?500:10000));assert.ok(p.triangles>(p.group?1000:20000));
    const pos=Buffer.from(p.positions,'base64'),indices=Buffer.from(p.indices,'base64');
    assert.equal(pos.length,p.vertices*3*2);assert.equal(indices.length,p.triangles*3*2);
    for(let i=0;i<indices.length;i+=2)assert.ok(indices.readUInt16LE(i)<p.vertices);
    assert.equal(Buffer.from(p.labels,'base64').length,p.vertices);
  }
}
console.log('Web checks passed: geometry, model-progress mapping, sample metadata, CT assets, four panels and DOM bindings.');
const referencePacked=JSON.parse(fs.readFileSync(path.join(root,'assets/reference-data.json'),'utf8'));
const reference=JSON.parse(require('node:zlib').gunzipSync(Buffer.from(referencePacked.join(''),'base64')).toString());
assert.equal(Buffer.from(reference.codes,'base64').length,m.count*m.width*m.height);assert.equal(reference.planes.length,m.count);assert.equal(reference.counts.length,m.count);
for(const plane of reference.planes){assert.equal(plane.corners.length,4);assert.equal(plane.equation.length,4);const [a,b,c,d]=plane.equation;assert.ok(Math.abs(Math.hypot(a,b,c)-1)<1e-4);for(const p of plane.corners)assert.ok(Math.abs(a*p[0]+b*p[1]+c*p[2]+d)<.005);}
console.log('Real brain/internal meshes and CT reference planes validated.');
// Exercise the browser reference loader without relying on a script-created global.
(async()=>{
 const code=fs.readFileSync(path.join(root,'ct-reference.js'),'utf8');
 for(const offline of [false,true]){
  const ctx={window:{},document:{getElementById:()=>offline?{textContent:JSON.stringify(referencePacked)}:null},fetch:async url=>{assert.equal(url,'assets/reference-data.json');return {ok:true,json:async()=>referencePacked};},Uint8Array,atob,Blob,Response,DecompressionStream,JSON,Error};
  vm.createContext(ctx);vm.runInContext(code,ctx);const loaded=await ctx.window.CT_REFERENCE_READY;
  assert.equal(loaded.codes.length,m.width*m.height*m.count);assert.equal(loaded.planes.length,m.count);
 }
 console.log('Online JSON and offline embedded reference loaders passed.');
})().catch(error=>{console.error(error);process.exitCode=1;});
