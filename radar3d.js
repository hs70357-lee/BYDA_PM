// 로그인 화면의 3D 레이더. index.html이 로그인 화면을 띄운 뒤 불러온다.
// 실패하거나 느리면 아무것도 바꾸지 않고 false를 돌려주며, 그때는 기존 CSS 레이더가 그대로 보인다.
import * as T from './vendor/three/three.min.js';
const R=11,TURN=5.2,CY=[.42,.82,1],OR=[1,.55,.2]; // 판 반지름, 한 바퀴 시간(초), 하늘색, 주황색
const roadX=z=>2.1*Math.sin(z*.26);
let cur=null;

// 레이더 빛이 지나간 뒤 서서히 어두워지는 정도 (점 · 선 공용)
const GLOW=`uniform float uA;uniform float uStill;
float glow(vec3 w){float d=mod(uA-atan(w.z,w.x),6.2831853);float r=length(w.xz);return mix(exp(-d*.45),.55,uStill)*(1.-smoothstep(${(R*.8).toFixed(1)},${R.toFixed(1)},r));}`;
const U={uA:{value:0},uStill:{value:0},uPx:{value:1}};
const mat=(v,f)=>new T.ShaderMaterial({uniforms:U,vertexShader:v,fragmentShader:f,transparent:true,depthWrite:false,depthTest:false,premultipliedAlpha:true,blending:T.AdditiveBlending});

function make(){
 const scene=new T.Scene(),world=new T.Group();scene.add(world);
 // 바닥 판: 거리 고리 · 십자선 · 도는 빛
 const disc=new T.Mesh(new T.CircleGeometry(R,96),mat(`varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 `${GLOW}varying vec2 p;
 float ln(float x,float w){return 1.-smoothstep(0.,fwidth(x)*w,abs(x));}
 void main(){float r=length(p)/${R.toFixed(1)};float q=r*6.;float ring=1.-smoothstep(0.,fwidth(q)*1.4,abs(fract(q+.5)-.5));float cross=max(ln(p.x,1.2),ln(p.y,1.2));
 float d=mod(uA-atan(-p.y,p.x),6.2831853);float sw=(exp(-d*2.4)*.5+smoothstep(.03,0.,d)*.5)*(1.-uStill);
 float edge=ln(r-.985,2.);float fade=1.-smoothstep(.55,1.,r)*.6;
 float a=(ring*.24+cross*.14+sw*.6+.05)*fade+edge*.45;gl_FragColor=vec4(vec3(.36,.72,1.)*a,a);}`));
 disc.rotation.x=-Math.PI/2;world.add(disc);
 // 점: 빛이 지나가면 살짝 떠오르며 밝아진다
 const dots=mat(`${GLOW}uniform float uPx;attribute vec3 color;varying vec3 c;varying float g;
 void main(){vec4 w=modelMatrix*vec4(position,1.);g=glow(w.xyz);w.y+=g*.12;c=color;vec4 m=viewMatrix*w;gl_Position=projectionMatrix*m;gl_PointSize=uPx*(1.+g*.9)*70./-m.z;}`,
 `varying vec3 c;varying float g;void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,.12,d)*(.16+g*.95);gl_FragColor=vec4(c*a,a*.5*max(c.r,c.b));}`);
 const lines=mat(`${GLOW}attribute vec3 color;varying vec3 c;varying float g;void main(){vec4 w=modelMatrix*vec4(position,1.);g=glow(w.xyz);c=color;gl_Position=projectionMatrix*viewMatrix*w;}`,
 `varying vec3 c;varying float g;void main(){float a=g*.8;gl_FragColor=vec4(c*a,a*.5*max(c.r,c.b));}`);
 const geo=(p,c)=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(p),3));g.setAttribute('color',new T.BufferAttribute(new Float32Array(c),3));return g};
 const add=(o,parent=world)=>{o.frustumCulled=false;parent.add(o);return o};
 let s=7;const rnd=()=>(s=(s*16807)%2147483647)/2147483647; // 늘 같은 모양이 나오게 고정한 난수
 const P=[],C=[],put=(x,y,z,k=CY,b=1)=>{P.push(x,y,z);C.push(k[0]*b,k[1]*b,k[2]*b)};
 // 도로 가장자리와 차선
 for(let z=-R;z<R;z+=.09)for(const o of [-1.5,1.5])put(roadX(z)+o+(rnd()-.5)*.05,0,z,CY,.9);
 for(let z=-R;z<R;z+=.1)if(Math.floor(z/.8)%2)put(roadX(z),0,z,[1,1,1],.8);
 for(let i=0;i<900;i++){const z=(rnd()*2-1)*R;put(roadX(z)+(rnd()-.5)*2.8,rnd()*.03,z,CY,.35)}
 // 길가 건물: 벽면에만 점을 찍어 라이다처럼 보이게 한다
 for(let i=0;i<16;i++){const z=-9+(i%8)*2.5+rnd(),side=i<8?-1:1,x=roadX(z)+side*(3.2+rnd()*2.6),w=.8+rnd()*.8,d=.8+rnd()*.8,h=.7+rnd()*2;
  for(let j=0;j<280;j++){const u=rnd()*2-1,f=rnd()<.5;put(x+(f?u*w:(rnd()<.5?-w:w))*.5,Math.floor(rnd()*h*7)/7,z+(f?(rnd()<.5?-d:d):u*d)*.5,CY,.6)}}
 for(let i=0;i<700;i++){const a=rnd()*6.283,r=Math.sqrt(rnd())*R;put(Math.cos(a)*r,rnd()*.05,Math.sin(a)*r,CY,.3)}
 add(new T.Points(geo(P,C),dots));
 // 차량: 점 구름과 감지 상자. 한 대만 주황색으로 표시한다
 const cars=[[-8,1,1.1,0],[-2,1,.9,0],[5,1,1.3,1],[8,-1,1,0],[1,-1,1.2,0],[-6,-1,.8,0]].map(([z,dir,v,hot])=>{const p=[],c=[],k=hot?OR:CY;
  for(let j=0;j<240;j++){const top=rnd()<.4,L=top?.55:1,H=top?.52:.32,f=Math.floor(rnd()*3),e=()=>rnd()*2-1,sg=rnd()<.5?-1:1;p.push((f===0?sg:e())*.36,(top?.32:0)+(f===1?1:rnd())*(top?H-.32:H)+.05,(f===2?sg:e())*.8*L);c.push(...k)}
  const g=new T.Group();add(new T.Points(geo(p,c),dots),g);
  const x=.48,y=.72,l=.95,V=[[-x,0,-l],[x,0,-l],[x,0,l],[-x,0,l],[-x,y,-l],[x,y,-l],[x,y,l],[-x,y,l]],E=[0,1,1,2,2,3,3,0,4,5,5,6,6,7,7,4,0,4,1,5,2,6,3,7];
  add(new T.LineSegments(geo(E.flatMap(i=>V[i]),E.flatMap(()=>k)),lines),g);world.add(g);return{g,z,dir,v}});
 const place=t=>{for(const c of cars){let z=(c.z+c.dir*c.v*t+R)%(2*R);if(z<0)z+=2*R;z-=R;c.g.position.set(roadX(z)+c.dir*.75,0,z);c.g.rotation.y=Math.atan(2.1*.26*Math.cos(z*.26))}};
 return{scene,place}}

export function radar3d(host,onFail){
 if(cur){cur.move(host);return true} // 로그인 실패로 화면을 다시 그릴 때는 쓰던 화면을 옮겨 붙인다
 let gl;try{gl=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power',failIfMajorPerformanceCaveat:true})}catch{return false}
 const still=matchMedia('(prefers-reduced-motion:reduce)').matches,cam=new T.PerspectiveCamera(38,1,.1,60),{scene,place}=make();
 let raf=0,last=0,t=0,n=0,slow=0,mx=0,my=0,cx=0,cy=0,box=host;
 const draw=()=>{cam.position.set(cx*1.8,9.4-cy,17.5);cam.lookAt(0,.2,.2);gl.render(scene,cam)};
 const size=()=>{const w=box.clientWidth,h=box.clientHeight;if(!w||!h)return;const pr=Math.min(devicePixelRatio||1,1.5);gl.setPixelRatio(pr);gl.setSize(w,h,false);cam.aspect=w/h;
  cam.setViewOffset(w,h,-w*.13,h*.02,w,h);U.uPx.value=pr*h/800;cam.updateProjectionMatrix();if(still)draw()}; // 판을 오른쪽으로 옮겨 왼쪽 글자를 비켜 간다
 const ptr=e=>{mx=e.clientX/innerWidth*2-1;my=e.clientY/innerHeight*2-1};
 const ro=new ResizeObserver(size);
 const stop=()=>{cancelAnimationFrame(raf);ro.disconnect();removeEventListener('pointermove',ptr);scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});gl.dispose();gl.domElement.remove();cur=null};
 const fail=()=>{stop();onFail()};
 const move=h=>{box=h;h.append(gl.domElement);ro.disconnect();ro.observe(h);size()};
 cur={move};gl.domElement.addEventListener('webglcontextlost',fail);
 U.uStill.value=still?1:0;U.uA.value=-.9;place(0);move(host);draw();
 // 로그인하면 화면에서 빠지므로 완전히 멈춘다
 if(still){const mo=new MutationObserver(()=>{if(!document.body.classList.contains('auth')){mo.disconnect();stop()}});mo.observe(document.body,{attributes:true,attributeFilter:['class']});return true}
 addEventListener('pointermove',ptr,{passive:true});
 const loop=now=>{if(!document.body.classList.contains('auth'))return stop();
  const dt=last?now-last:16;last=now;
  if(dt<500&&++n<=90&&n>10){slow+=dt;if(n===90&&slow/80>45)return fail()} // 초당 22장보다 느린 PC는 기존 화면으로
  t+=Math.min(dt,100)/1000;U.uA.value=t/TURN*6.2831853-.9;place(t);cx+=(mx-cx)*.04;cy+=(my-cy)*.04;draw();raf=requestAnimationFrame(loop)};
 raf=requestAnimationFrame(loop);return true}
