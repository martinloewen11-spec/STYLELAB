(()=>{'use strict';
const $=id=>document.getElementById(id),canvas=$('figure'),ctx=canvas.getContext('2d',{alpha:true}),TAU=Math.PI*2;
const palette=['#eee9df','#c7b394','#7d6650','#3d4658','#42664e','#853d49','#293034','#131516','#9aabbf','#b76a3f'];
const modes={
 top:{title:'Oberteil',num:'01 / BASE',choices:[['tee','T-Shirt'],['long','Longsleeve'],['shirt','Hemd'],['tank','Tanktop'],['polo','Polo'],['crop','Cropped T-Shirt']],fits:[['regular','Regular'],['slim','Slim'],['wide','Oversize']]},
 mid:{title:'Mittlere Schicht',num:'02 / LAYER',choices:[['none','Keine'],['hoodie','Hoodie'],['sweater','Pullover'],['cardigan','Cardigan'],['vest','Strickweste'],['zip','Zip-Hoodie']],fits:[['regular','Regular'],['slim','Slim'],['wide','Oversize']]},
 outer:{title:'Jacke / Mantel',num:'03 / OUTER',choices:[['none','Keine'],['leather','Lederjacke'],['denim','Jeansjacke'],['bomber','Bomberjacke'],['blazer','Blazer'],['coat','Langer Mantel'],['puffer','Pufferjacke'],['vest','Pufferweste']],fits:[['regular','Regular'],['slim','Slim'],['wide','Oversize']]},
 pants:{title:'Hose',num:'04 / BOTTOM',choices:[['jeans','Jeans'],['chino','Chino'],['cargo','Cargo'],['sweat','Jogginghose'],['shorts','Shorts'],['bshort','Baggy Shorts'],['trouser','Anzughose']],fits:[['regular','Straight'],['slim','Slim'],['wide','Baggy'],['flare','Flared']]},
 shoes:{title:'Schuhe',num:'05 / SHOES',choices:[['sneaker','Sneaker'],['high','High-Top'],['boots','Boots'],['loafer','Loafer'],['sport','Runner']],fits:[['regular','Standard'],['wide','Chunky']]},
 accessory:{title:'Accessoire',num:'06 / EXTRA',choices:[['none','Keine'],['cap','Cap'],['beanie','Beanie'],['scarf','Schal'],['bag','Crossbody-Bag']],fits:[['regular','Standard']]}
};
const preset={
 street:{top:['tee','#eee9df','wide'],mid:['hoodie','#a8a39b','wide'],outer:['none','#293034','regular'],pants:['jeans','#486178','wide'],shoes:['sneaker','#eee9df','wide'],accessory:['cap','#30363b','regular']},
 classic:{top:['shirt','#f3eee1','regular'],mid:['vest','#a38b6d','regular'],outer:['blazer','#665c50','regular'],pants:['trouser','#b7a58c','regular'],shoes:['loafer','#392921','regular'],accessory:['none','#293034','regular']},
 biker:{top:['tee','#eee9df','regular'],mid:['none','#6d6963','regular'],outer:['leather','#222425','regular'],pants:['jeans','#353d49','regular'],shoes:['boots','#292725','wide'],accessory:['none','#293034','regular']},
 summer:{top:['polo','#e8d9bb','regular'],mid:['none','#b8a78d','regular'],outer:['none','#bbb4a7','regular'],pants:['shorts','#7e8b6f','regular'],shoes:['sneaker','#f4f0e2','regular'],accessory:['cap','#6f7059','regular']}
};
const makeState=(p='biker')=>({parts:Object.fromEntries(Object.entries(preset[p]).map(([k,v])=>[k,{type:v[0],color:v[1],fit:v[2]}])),body:'neutral',skin:'#b6a48e',name:''});
const load=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}};
const store=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}};
let state=load('stylelab.3d.current.v1',makeState()),saved=load('stylelab.3d.saved.v1',[]);if(!state.parts||!Object.keys(modes).every(k=>state.parts[k]))state=makeState();
let angle=.27,pitch=.055,zoom=1,spin=false,frame=0,last=0,faces=[],pointer=null;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t;
const rgb=c=>{const x=parseInt(c.replace('#',''),16);return [(x>>16)&255,(x>>8)&255,x&255]};
const tint=(c,t)=>'#'+rgb(c).map(n=>Math.round(clamp(n+(t>0?255-n:n)*t,0,255)).toString(16).padStart(2,'0')).join('');
const sub=(a,b)=>a.map((x,i)=>x-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),unit=a=>{let l=Math.hypot(...a)||1;return a.map(v=>v/l)};
function addFace(v,c,gloss=0){let n=unit(cross(sub(v[1],v[0]),sub(v[2],v[0])));let m=v.reduce((out,a)=>out.map((x,i)=>x+a[i]/v.length),[0,0,0]);faces.push({v,n,m,c:rgb(c),gloss})}
function surface(rings,c,opt={}){const N=opt.N||32,a=opt.start??0,b=opt.end??TAU,G=opt.gloss||0;const vr=rings.map(r=>Array.from({length:N+1},(_,i)=>{let t=mix(a,b,i/N);return [r[0]+Math.sin(t)*r[3],r[1],r[2]+Math.cos(t)*r[4]]}));for(let j=0;j<vr.length-1;j++)for(let i=0;i<N;i++){const ca=opt.band&&opt.band(j,i)?opt.band(j,i):c;addFace([vr[j][i],vr[j+1][i],vr[j+1][i+1],vr[j][i+1]],ca,G)}if(opt.cap!==false){for(let i=0;i<N;i++){addFace([[rings[0][0],rings[0][1],rings[0][2]],vr[0][i],vr[0][i+1]],c,G);const l=vr.length-1;addFace([[rings[l][0],rings[l][1],rings[l][2]],vr[l][i+1],vr[l][i]],c,G)}}return vr}
function ell(x,y,z,rx,ry,rz,c,gloss=0){let rings=[];for(let i=0;i<=12;i++){let t=Math.PI*i/12;rings.push([x,y-ry*Math.cos(t),z,Math.max(.001,rx*Math.sin(t)),Math.max(.001,rz*Math.sin(t))])}surface(rings,c,{gloss,N:26})}
function tube(points,c,r=.012,gloss=0){for(let k=0;k<points.length-1;k++){let a=points[k],b=points[k+1],d=unit(sub(b,a)),u=unit(cross(d,Math.abs(d[1])>.8?[1,0,0]:[0,1,0])),v=cross(d,u);let rings=[a,b].map(p=>Array.from({length:9},(_,i)=>p.map((x,j)=>x+r*(Math.cos(i*TAU/8)*u[j]+Math.sin(i*TAU/8)*v[j]))));for(let i=0;i<8;i++)addFace([rings[0][i],rings[1][i],rings[1][i+1],rings[0][i+1]],c,gloss)}}
function trimRing(r,c,g=0){surface([[r[0],r[1]-.016,r[2],r[3]+.005,r[4]+.005],[r[0],r[1]+.016,r[2],r[3]+.005,r[4]+.005]],c,{cap:false,gloss:g})}
function panel(x,y,z,w,h,c,lean=0){let q=[[x-w/2,y-h/2,z],[x-w/2+lean,y+h/2,z+.006],[x+w/2+lean,y+h/2,z+.006],[x+w/2,y-h/2,z]];addFace(q,c);tube([q[0],q[1],q[2],q[3],q[0]],tint(c,-.2),.006)}
const F=()=>state.body==='slim'?.9:state.body==='broad'?1.13:1;
const fit=p=>p.fit==='wide'?1.19:p.fit==='slim'?.91:1;
const part=k=>state.parts[k];
function body(){let f=F(),skin=state.skin,dc=tint(skin,-.08);
 surface([[0,1.63,0,.24*f,.145],[0,1.83,0,.29*f,.17],[0,2.1,0,.245*f,.155],[0,2.38,0,.33*f,.18],[0,2.62,0,.39*f,.155],[0,2.74,0,.24*f,.115],[0,2.81,0,.115,.10]],skin);
 surface([[0,2.68,0,.111,.105],[0,2.9,0,.103,.096],[0,2.98,0,.115,.108]],skin);
 // A neutral, softly sculpted mannequin head, not a cartoon face.
 surface([[0,2.94,.014,.078,.09],[0,2.99,.018,.128,.112],[0,3.10,.014,.157,.137],[0,3.23,0,.163,.144],[0,3.33,-.006,.141,.129],[0,3.4,-.01,.087,.08],[0,3.425,-.01,.004,.004]],skin,{N:40});ell(0,3.115,.137,.024,.044,.023,tint(skin,.025));for(let s of [-1,1])ell(s*.159,3.12,0,.022,.053,.036,dc);
 for(let s of [-1,1]){let x=s*.16*f;surface([[x,.12,0,.081,.087],[x,.44,0,.087,.085],[x,.88,0,.095,.104],[x,1.15,0,.117,.123],[x,1.6,0,.135,.137],[x,1.77,0,.132,.136]],skin);ell(x,.085,.075,.093,.081,.18,skin);let a=s*f;surface([[a*.57,1.48,.01,.063,.065],[a*.55,1.72,.012,.071,.074],[a*.51,2.10,.007,.084,.085],[a*.43,2.43,0,.103,.108],[a*.34,2.62,0,.113,.113]],skin);ell(a*.58,1.39,.015,.066,.12,.065,skin);ell(a*.53,1.43,.052,.025,.062,.025,skin)}
}
function torso(p,layer){if(p.type==='none')return;let c=p.color,f=F(),wide=fit(p),t=p.type,g=t==='leather'?.55:t==='puffer'||t==='bomber'?.18:0,outer=layer===2,mid=layer===1,base=layer===0,offset=layer*.035,open=['leather','denim','blazer','coat','cardigan','zip'].includes(t),sleeveless=['tank','vest'].includes(t),short=['tee','polo','crop'].includes(t),puff=t==='puffer'||(outer&&t==='vest'),long=t==='coat',hem=long?1.12:t==='crop'?2.17:(t==='bomber'||t==='leather')?1.79:mid?1.72:1.75,wr=(v)=>v*f*wide+offset,dp=(v)=>v+(offset*.85)+(puff?.045:0);
 let rs=[[0,hem,0,wr(long?.36:.29),dp(.169)],[0,hem+.04,0,wr(long?.36:.295),dp(.173)],[0,Math.max(hem+.12,1.96),0,wr(.275),dp(.166)],[0,2.19,0,wr(.275),dp(.17)],[0,2.43,0,wr(.345),dp(.19)],[0,2.61,0,wr(.405),dp(.172)],[0,2.70,0,wr(.32),dp(.141)],[0,2.76,0,base?.12:.14+offset*.2,.125+offset*.2]];
 // Keep garment outer shells outside underlayers even when the outer fit is slim.
 if(layer>0){let inner=Math.max(fit(part('top')),outer&&part('mid').type!=='none'?fit(part('mid')):1);for(let r of rs){if(r[1]<2.7){r[3]=Math.max(r[3],(r[3]-offset)/wide*inner+offset);r[4]+=layer*.007}}}
 let a=open?(t==='blazer'||t==='coat'?.46:.49):0,b=TAU-a;
 surface(rs,c,{start:a,end:b,cap:!open,gloss:g,band:puff?(j,i)=>j<5&&(j===1||j===3)?tint(c,-.09):null:null});
 const seam=tint(c,-.23),edge=tint(c,.13);
 if(open){for(let s of [-1,1]){let points=rs.map(r=>[s*Math.sin(a)*r[3],r[1],Math.cos(a)*r[4]+.003]);tube(points,seam,.012,g);if(t==='leather'||t==='zip'||t==='denim')tube(points.map(q=>[q[0]*1.09,q[1],q[2]+.006]),t==='leather'?'#998f7d':edge,.004,g);
  if(['leather','blazer','coat','denim'].includes(t)){let z=rs[4][4]+.048,x=s*.11;addFace([[x,2.69,z-.045],[s*.23,2.56,z],[s*.105,2.32,z],[s*.045,2.63,z]],tint(c,-.09),g);tube([[s*.23,2.56,z],[s*.105,2.32,z]],edge,.006,g);}
  if(['leather','denim','blazer','coat','cardigan'].includes(t)){let z=rs[3][4]*.84+.025;tube([[s*.16,2.08,z],[s*.27,2.15,z*.8]],t==='leather'?'#8f8778':seam,.009,g)}
 }if(t==='coat'||t==='blazer'||t==='cardigan')for(let i=0;i<4;i++)ell(.11,1.93+i*.115,rs[3][4]+.014,.016,.016,.009,seam,.2);
 }else{trimRing(rs[0],tint(c,-.1),g);surface([[0,2.735,0,.144+offset*.2,.127+offset*.2],[0,2.772,0,.143+offset*.2,.127+offset*.2]],tint(c,-.13),{cap:false,gloss:g});
 if(t==='shirt'||t==='polo'){for(let s of [-1,1])addFace([[0,2.7,.148],[s*.12,2.77,.125],[s*.182,2.59,.18],[s*.065,2.635,.195]],edge);tube([[0,2.68,.17],[0,2.25,.194],[0,hem+.03,.178]],seam,.007);for(let j=0;j<(t==='shirt'?5:2);j++)ell(.01,2.58-j*.125,.206,.013,.013,.007,tint(c,-.23));}
 if(t==='hoodie'){surface([[0,2.66,-.095,.22,.15],[0,2.82,-.13,.205,.135],[0,2.94,-.13,.155,.115],[0,2.98,-.13,.085,.09]],c,{gloss:0});for(let s of [-1,1])tube([[s*.066,2.7,.169],[s*.09,2.56,.214],[s*.086,2.4,.225]],tint(c,.25),.006);panel(0,1.98,rs[2][4]+.006,.37,.13,tint(c,-.07));}
 }
 if(!sleeveless){for(let s of [-1,1]){let x=s*f,delta=offset+(puff?.045:0),sArm=wide*(layer===0?1:1.06),end=short?2.36:1.63;let ra=short?[[x*.44,2.36,0,.117*sArm+delta,.112*sArm+delta],[x*.43,2.45,0,.126*sArm+delta,.128*sArm+delta],[x*.34,2.64,0,.13*sArm+delta,.13*sArm+delta]]:[[x*.567,end,.01,.074*sArm+delta,.08*sArm+delta],[x*.55,1.86,.008,.088*sArm+delta,.09*sArm+delta],[x*.51,2.12,0,.105*sArm+delta,.11*sArm+delta],[x*.43,2.43,0,.125*sArm+delta,.125*sArm+delta],[x*.34,2.64,0,.13*sArm+delta,.13*sArm+delta]];
 surface(ra,c,{gloss:g,N:28});trimRing(ra[0],tint(c,-.15),g);if(puff&&!short)trimRing(ra[2],tint(c,-.08),g);}
 }
 if(t==='puffer'||outer&&t==='vest'){for(let j of [1,2,3,4]){let r=rs[j];trimRing(r,tint(c,-.07),g)}}
}
function pants(){let p=part('pants'),c=p.color,t=p.type,f=F(),w=fit(p),short=t==='shorts'||t==='bshort',lo=short?(t==='bshort'?.94:1.14):.15,wide=t==='bshort'?1.28:w,flare=p.fit==='flare';const seam=tint(c,-.19),stitch=tint(c,.19);
 surface([[0,1.54,0,.30*f*Math.max(w,1),.177],[0,1.72,0,.325*f*Math.max(w,1),.194],[0,1.88,0,.30*f*Math.max(w,1),.186]],c);
 trimRing([0,1.87,0,.304*f*Math.max(w,1),.188],seam);
 for(let s of [-1,1]){let x=s*.163*f;let rs=[[x,lo,0,(short?.138:flare?.165:.102)*wide,.115*wide],[x,lo+.045,0,(short?.143:flare?.167:.103)*wide,.116*wide],[x,short?1.44:.61,0,(short?.15:flare?.122:.106)*wide,.12*wide],[x,1.05,0,.125*wide,.125*wide],[x,1.42,0,.15*wide,.151*wide],[x,1.78,0,.168*Math.max(wide,1),.169*Math.max(wide,1)]].filter((r,i,a)=>i===0||r[1]>a[i-1][1]);rs.sort((a,b)=>a[1]-b[1]);surface(rs,c,{N:32});trimRing(rs[0],tint(c,-.12));
 let points=rs.map(r=>[r[0]+s*r[3]*.86,r[1],r[4]*.5]);tube(points,seam,.006);if(t==='jeans')tube(points.map(p=>[p[0]-s*.013,p[1],p[2]+.008]),stitch,.004);if(t==='trouser'||t==='chino')tube(rs.map(r=>[r[0],r[1],r[4]+.003]),tint(c,.07),.004);if(t==='cargo'){let z=.142*wide+.012;panel(x+s*.045,1.27,z,.178*wide,.20,tint(c,-.04),s*.013);tube([[x-.07,1.35,z+.005],[x+.09,1.35,z+.005]],seam,.008)}if(t==='jeans'||t==='chino')tube([[x-s*.028,1.78,.177],[x+s*.065,1.64,.148]],stitch,.007);
 }
}
function shoes(){let p=part('shoes'),c=p.color,f=F(),t=p.type,chunk=p.fit==='wide'?1.22:1,boot=t==='boots'||t==='high',sole=t==='loafer'?tint(c,-.32):t==='boots'?'#292725':tint(c,.54);
 for(let s of [-1,1]){let x=s*.16*f;surface([[x,.025,.066,.12*chunk,.212],[x,.066,.066,.125*chunk,.218],[x,.083,.066,.124*chunk,.216]],sole,{N:30});
 surface([[x,.08,.066,.12*chunk,.212],[x,.125,.067,.117*chunk,.212],[x,.18,.036,.101*chunk,.177],[x,.22,.005,.09*chunk,.115]],c,{N:32,gloss:t==='loafer'||t==='boots'?.35:0});if(boot)surface([[x,.128,-.015,.113*chunk,.114],[x,.29,-.014,.105*chunk,.108],[x,t==='boots'?.43:.34,-.014,.111*chunk,.105]],c,{gloss:t==='boots'?.3:0});
 if(t!=='loafer'){let lace=tint(c,t==='boots'?.15:.52);for(let i=0;i<4;i++){let z=.075+i*.033,y=.205-i*.017;tube([[x-.058,y,z],[x+.058,y,z]],lace,.008)}}else tube([[x-.084,.169,.09],[x+.084,.169,.09]],tint(c,-.25),.012,.2);
 }
}
function accessory(){let p=part('accessory'),t=p.type,c=p.color;if(t==='none')return;
 if(t==='cap'){surface([[0,3.23,0,.173,.154],[0,3.32,0,.173,.155],[0,3.42,-.01,.124,.119],[0,3.45,-.01,.03,.03]],c,{N:32});surface([[0,3.21,.121,.155,.19],[0,3.23,.121,.155,.19]],tint(c,-.1),{start:-1.55,end:1.55,N:22});ell(0,3.455,-.01,.016,.016,.014,tint(c,-.1))}
 if(t==='beanie'){surface([[0,3.23,0,.174,.155],[0,3.32,0,.172,.155],[0,3.42,-.013,.136,.128],[0,3.48,-.01,.044,.04]],c,{N:36});trimRing([0,3.24,0,.176,.156],tint(c,-.17));}
 if(t==='scarf'){surface([[0,2.7,0,.187,.18],[0,2.83,0,.18,.16]],c,{N:28});panel(.1,2.49,.24,.14,.42,c,.015);panel(-.07,2.37,.245,.14,.52,tint(c,-.06),-.012);}
 if(t==='bag'){let f=F();tube([[-.31*f,2.67,.2],[-.12,2.37,.25],[.16,2.09,.255],[.36*f,1.85,.21]],c,.022);tube([[-.31*f,2.67,-.18],[-.1,2.35,-.24],[.24,1.96,-.24],[.36*f,1.85,-.16]],c,.022);surface([[.30*f,1.77,.18,.17,.08],[.30*f,1.83,.21,.195,.10],[.30*f,2.01,.21,.19,.09],[.30*f,2.05,.19,.14,.07]],c,{gloss:.15});tube([[.13*f,1.99,.3],[.44*f,1.99,.3]],tint(c,.35),.009)}
}
function rebuild(){faces=[];body();pants();shoes();torso(part('top'),0);torso(part('mid'),1);torso(part('outer'),2);accessory();draw()}
function draw(){if(!ctx)return;let rect=canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,1.45),W=Math.round(rect.width*dpr),H=Math.round(rect.height*dpr);if(!W||!H)return;if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}ctx.clearRect(0,0,W,H);const scale=Math.min(H/3.91,W/2.1)*zoom,cx=W*.5,cy=H*.53,cos=Math.cos(angle),sin=Math.sin(angle),pc=Math.cos(pitch),ps=Math.sin(pitch);
 const rot=([x,y,z])=>{let xx=x*cos+z*sin,zz=-x*sin+z*cos;return [xx,y*pc-zz*ps,y*ps+zz*pc]};
 const project=v=>{let r=rot([v[0],v[1]-1.72,v[2]]);return [cx+r[0]*scale,cy-r[1]*scale,r[2]]};
 let foot=project([0,.015,0]);let shadow=ctx.createRadialGradient(foot[0],foot[1]+3*dpr,0,foot[0],foot[1]+3*dpr,scale*.65);shadow.addColorStop(0,'rgba(49,39,28,.26)');shadow.addColorStop(1,'rgba(49,39,28,0)');ctx.save();ctx.translate(foot[0],foot[1]);ctx.scale(1,.20);ctx.translate(-foot[0],-foot[1]);ctx.fillStyle=shadow;ctx.beginPath();ctx.arc(foot[0],foot[1]+3*dpr,scale*.65,0,TAU);ctx.fill();ctx.restore();
 const light=unit([-.45,.65,.78]),light2=unit([.7,.35,-.5]);let rendered=faces.map(f=>{let n=rot(f.n),m=project(f.m),p=f.v.map(project);return {f,p,n,z:m[2]}}).sort((a,b)=>a.z-b.z);
 // Z-buffer rasterization: every face has per-pixel depth, so underlying layers
 // cannot bleed through outer garments as the mannequin rotates.
 let raster=draw.raster||(draw.raster=document.createElement('canvas'));if(raster.width!==W||raster.height!==H){raster.width=W;raster.height=H}
 const rc=raster.getContext('2d'),im=rc.createImageData(W,H),pix=im.data,depth=new Float32Array(W*H);depth.fill(-Infinity);
 function tri(a,b,c,co){let den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);if(Math.abs(den)<.001)return;
  let minX=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),maxX=Math.min(W-1,Math.ceil(Math.max(a[0],b[0],c[0]))),minY=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),maxY=Math.min(H-1,Math.ceil(Math.max(a[1],b[1],c[1])));let da=(b[1]-c[1])/den,db=(c[1]-a[1])/den;
  for(let y=minY;y<=maxY;y++){let xx=minX+.5,yy=y+.5,u=((b[1]-c[1])*(xx-c[0])+(c[0]-b[0])*(yy-c[1]))/den,v=((c[1]-a[1])*(xx-c[0])+(a[0]-c[0])*(yy-c[1]))/den,k=y*W+minX;
   for(let x=minX;x<=maxX;x++,k++,u+=da,v+=db){let w=1-u-v;if(u<-.001||v<-.001||w<-.001)continue;let z=u*a[2]+v*b[2]+w*c[2];if(z<=depth[k])continue;depth[k]=z;let q=k*4;pix[q]=co[0];pix[q+1]=co[1];pix[q+2]=co[2];pix[q+3]=255;}
  }
 }
 let vdir=[0,0,1],half=unit(light.map((x,i)=>x+vdir[i]));for(let o of rendered){let {f,p,n}=o;if(n[2]<0)n=n.map(v=>-v);
  let diffuse=Math.max(0,dot(n,light)),rim=Math.max(0,dot(n,light2)),spec=Math.pow(Math.max(0,dot(n,half)),15)*f.gloss*.42, shade=.64+.36*diffuse+.10*rim;
  let color=f.c.map(x=>Math.round(clamp(x*shade+spec*195,0,255)));for(let i=1;i<p.length-1;i++)tri(p[0],p[i],p[i+1],color);
 }
 rc.putImageData(im,0,0);ctx.drawImage(raster,0,0);
}
function updateButtons(){document.querySelectorAll('[data-angle]').forEach(b=>{let target=Number(b.dataset.angle)*Math.PI/180;let dist=Math.abs(Math.atan2(Math.sin(angle-target),Math.cos(angle-target)));b.setAttribute('aria-pressed',String(dist<.08))})}
function active(){if(!spin)return;frame=requestAnimationFrame(t=>{let elapsed=last?Math.min(50,t-last):16;last=t;angle+=elapsed*.00045;draw();active()})}
function stopSpin(){spin=false;last=0;cancelAnimationFrame(frame);$('rotate').setAttribute('aria-pressed','false')}
function sync(){store('stylelab.3d.current.v1',state);$('lookTitle').textContent=state.name||'Everyday edit';rebuild()}
function controlHTML(){let p=$('layerControls');p.replaceChildren();for(let [k,d] of Object.entries(modes)){let item=part(k),section=document.createElement('section');section.className='garment';let h=document.createElement('div');h.className='garment-top';h.innerHTML='<b>'+d.title+'</b><span>'+d.num+'</span>';let row=document.createElement('div');row.className='garment-fields';function select(choices,field,label){let el=document.createElement('select');el.id=k+'-'+field;el.setAttribute('aria-label',label);for(let [v,n] of choices){let o=document.createElement('option');o.value=v;o.textContent=n;el.append(o)}el.value=item[field];el.disabled=field==='fit'&&item.type==='none';el.addEventListener('change',()=>{item[field]=el.value;sync();if(field==='type')controlHTML()});return el}
 let color=document.createElement('input');color.type='color';color.id=k+'-color';color.value=item.color;color.disabled=item.type==='none';color.setAttribute('aria-label',d.title+' Farbe');color.addEventListener('input',()=>{item.color=color.value;sync();swatches.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.color===item.color)))});row.append(select(d.choices,'type',d.title+' Schnitt'),select(d.fits,'fit',d.title+' Passform'),color);let swatches=document.createElement('div');swatches.className='swatches';for(let col of palette){let b=document.createElement('button');b.className='swatch';b.style.background=col;b.dataset.color=col;b.disabled=item.type==='none';b.setAttribute('aria-label',d.title+' '+col);b.setAttribute('aria-pressed',String(col===item.color));b.addEventListener('click',()=>{item.color=col;sync();color.value=col;swatches.querySelectorAll('button').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.color===col)))});swatches.append(b)}section.append(h,row,swatches);p.append(section)}$('body').value=state.body;$('skin').value=state.skin;$('lookName').value=state.name||''}
function newState(s){state=s;controlHTML();sync()}
const status=s=>$('status').textContent=s;
function thumb(){draw();let c=document.createElement('canvas');c.width=250;c.height=340;let cc=c.getContext('2d');cc.fillStyle='#eeeae4';cc.fillRect(0,0,250,340);let ratio=Math.min(250/canvas.width,340/canvas.height);cc.drawImage(canvas,(250-canvas.width*ratio)/2,(340-canvas.height*ratio)/2,canvas.width*ratio,canvas.height*ratio);return c.toDataURL('image/jpeg',.72)}
function list(){let root=$('savedLooks');root.replaceChildren();if(!saved.length){let d=document.createElement('div');d.className='empty';d.textContent='Noch keine 3D-Looks gespeichert.';root.append(d);return}for(let item of saved){let article=document.createElement('article');article.className='saved-card';let im=document.createElement('img');im.alt=item.state.name;im.src=item.thumb;let div=document.createElement('div');div.className='saved-copy';let h=document.createElement('h3');h.textContent=item.state.name;let p=document.createElement('p');p.textContent=new Date(item.date).toLocaleDateString('de-DE')+' · 3D Outfit';let open=document.createElement('button');open.textContent='Bearbeiten';open.onclick=()=>{newState(JSON.parse(JSON.stringify(item.state)));window.scrollTo({top:0,behavior:'smooth'});status('Look geöffnet.')};let del=document.createElement('button');del.textContent='Löschen';del.onclick=()=>{if(confirm('Diesen gespeicherten 3D-Look löschen?')){saved=saved.filter(x=>x.id!==item.id);store('stylelab.3d.saved.v1',saved);list()}};div.append(h,p,open,del);article.append(im,div);root.append(article)}}
$('body').onchange=e=>{state.body=e.target.value;sync()};$('skin').oninput=e=>{state.skin=e.target.value;sync()};$('lookName').oninput=e=>{state.name=e.target.value;store('stylelab.3d.current.v1',state);$('lookTitle').textContent=state.name||'Everyday edit'};
$('reset').onclick=()=>{newState(makeState());status('Grundlook wiederhergestellt.')};document.querySelectorAll('[data-preset]').forEach(b=>b.onclick=()=>{newState(makeState(b.dataset.preset));status('Vorlage geladen.')});
$('shuffle').onclick=()=>{const rand=a=>a[Math.floor(Math.random()*a.length)],s=makeState();for(let [k,d] of Object.entries(modes)){s.parts[k]={type:rand(d.choices)[0],color:rand(palette),fit:rand(d.fits)[0]}}newState(s);status('Neuer Mix erstellt.')};
$('saveLook').onclick=()=>{let name=$('lookName').value.trim();if(!name){$('lookName').focus();status('Gib deinem Look einen Namen.');return}state.name=name;let next=[{id:Date.now()+'-'+Math.random().toString(36).slice(2,7),date:new Date().toISOString(),state:JSON.parse(JSON.stringify(state)),thumb:thumb()},...saved].slice(0,40);if(!store('stylelab.3d.saved.v1',next)){status('Speicher voll. Lösche einen alten Look.');return}saved=next;sync();list();status('Look gespeichert.')};
$('download').onclick=()=>{let c=document.createElement('canvas');c.width=canvas.width;c.height=canvas.height;let cc=c.getContext('2d');cc.fillStyle='#e8e4de';cc.fillRect(0,0,c.width,c.height);cc.drawImage(canvas,0,0);let a=document.createElement('a');a.href=c.toDataURL('image/png');a.download=(state.name||'STYLELAB-3D').replace(/[^a-zA-Z0-9äöüÄÖÜß _-]/g,'')+'.png';a.click();status('Bild exportiert.')};
document.querySelectorAll('[data-angle]').forEach(b=>b.onclick=()=>{stopSpin();angle=Number(b.dataset.angle)*Math.PI/180;pitch=.055;updateButtons();draw()});
$('rotate').onclick=()=>{if(spin){stopSpin();return}spin=true;last=0;$('rotate').setAttribute('aria-pressed','true');active();updateButtons()};
$('zoomIn').onclick=()=>{zoom=clamp(zoom+.15,.65,1.65);draw()};$('zoomOut').onclick=()=>{zoom=clamp(zoom-.15,.65,1.65);draw()};$('resetView').onclick=()=>{stopSpin();angle=0;pitch=.055;zoom=1;updateButtons();draw()};
canvas.addEventListener('pointerdown',e=>{stopSpin();pointer={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId)});canvas.addEventListener('pointermove',e=>{if(!pointer||pointer.id!==e.pointerId)return;angle+=(e.clientX-pointer.x)*.012;pitch=clamp(pitch+(e.clientY-pointer.y)*.005,-.35,.35);pointer.x=e.clientX;pointer.y=e.clientY;updateButtons();draw()});for(let n of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(n,()=>{pointer=null});
canvas.addEventListener('wheel',e=>{e.preventDefault();zoom=clamp(zoom*(e.deltaY>0?.94:1.07),.65,1.65);draw()},{passive:false});canvas.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();stopSpin();angle+=e.key==='ArrowLeft'?-.13:e.key==='ArrowRight'?.13:0;pitch=clamp(pitch+(e.key==='ArrowUp'?-.06:e.key==='ArrowDown'?.06:0),-.35,.35);updateButtons();draw()}});
new ResizeObserver(draw).observe(canvas);controlHTML();list();sync();updateButtons();
})();
