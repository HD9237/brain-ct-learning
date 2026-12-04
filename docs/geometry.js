/* Pure geometric helpers, shared by rendering and node tests. LPS model coordinates. */
(function(root){
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  function crossings(points,z){
    const out=[];
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],dz=b[2]-a[2];
      if(Math.abs(dz)<1e-8){if(Math.abs(z-a[2])<1e-8)out.push(a);continue;}
      const t=(z-a[2])/dz;
      if(t>=0&&t<=1)out.push(a.map((v,j)=>v+t*(b[j]-v)));
    }
    return out.filter((p,i)=>out.findIndex(q=>Math.hypot(...p.map((v,j)=>v-q[j]))<.001)===i);
  }
  function section(c,r,z){const q=1-((z-c[2])/r[2])**2;return q<0?null:[c[0],c[1],r[0]*Math.sqrt(q),r[1]*Math.sqrt(q)];}
  function smooth(points,steps=8){
    const out=[];
    for(let i=0;i<points.length-1;i++)for(let k=0;k<steps;k++){
      const t=k/steps,p0=points[Math.max(0,i-1)],p1=points[i],p2=points[i+1],p3=points[Math.min(points.length-1,i+2)];
      out.push(p1.map((_,j)=>.5*((2*p1[j])+(-p0[j]+p2[j])*t+(2*p0[j]-5*p1[j]+4*p2[j]-p3[j])*t*t+(-p0[j]+3*p1[j]-3*p2[j]+p3[j])*t*t*t)));
    }
    out.push(points[points.length-1]);return out;
  }
  const levelFromIndex=(i,n)=>-160+240*i/(n-1);
  const indexFromLevel=(z,n)=>Math.round(clamp((z+160)/240,0,1)*(n-1));
  function project(p,camera,w,h){
    const x=p[0],y=p[1],z=p[2]-camera.center;
    const a=x*Math.cos(camera.yaw)-y*Math.sin(camera.yaw),b=x*Math.sin(camera.yaw)+y*Math.cos(camera.yaw);
    const vertical=z*Math.cos(camera.pitch)-b*Math.sin(camera.pitch),depth=b*Math.cos(camera.pitch)+z*Math.sin(camera.pitch);
    const s=camera.scale*Math.min(w/250,h/300)*560/(560-depth);
    return [w/2+a*s,h/2-vertical*s,depth,s];
  }
  const api={clamp,crossings,section,smooth,levelFromIndex,indexFromLevel,project};
  if(typeof module!=='undefined')module.exports=api;else root.AtlasGeometry=api;
})(typeof window!=='undefined'?window:globalThis);
