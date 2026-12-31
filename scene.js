// The living picture at the top of the page. If 3D is not available, the drawn picture in index.html stays.
(async () => {
const head = document.querySelector('header');
let T;
try { T = await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js'); } catch { return; }
const canvas = document.createElement('canvas');
canvas.id = 'gl'; canvas.setAttribute('aria-hidden', 'true');
let R;
try { R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch { return; }
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const small = Math.min(innerWidth, screen.width) < 700;
const F = 1.2, rnd = (a, b) => a + Math.random() * (b - a);
R.autoClear = false;
R.toneMapping = T.ACESFilmicToneMapping;

/* ---------- shared noise ---------- */
const NOISE = `
precision highp float;
float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n2(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
`;
const VERT = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new T.PlaneGeometry(2, 2);
const full = m => { const s = new T.Scene(), q = new T.Mesh(quad, m); q.frustumCulled = false; s.add(q); return s; };

/* ---------- the moon, modelled once into a texture ---------- */
const moonRT = new T.WebGLRenderTarget(1024, 1024, { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter });
const moonMat = new T.ShaderMaterial({ depthTest: false, vertexShader: VERT, fragmentShader: NOISE + `
varying vec2 vUv;
vec3 h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float s=0.;
 for(int k=0;k<8;k++){vec3 o=vec3(float(k&1),float((k>>1)&1),float((k>>2)&1));vec3 w=mix(1.-f,f,o);s+=h3(i+o).x*w.x*w.y*w.z;}return s;}
float f3(vec3 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*n3(p);p=p*2.03+1.7;a*=.5;}return s;}
float crat(vec3 p){vec3 i=floor(p);float s=0.;
 for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){vec3 c=i+vec3(x,y,z),r=h3(c+7.);
  float R=.12+.34*r.x*r.x,d=length(p-c-.2-.6*h3(c))/R;
  s+=(d<1.?(d*d-1.)*.75:0.)*R+exp(-pow((d-1.)*4.5,2.))*.38*R;}return s;}
float H(vec3 p){float q=smoothstep(.35,.62,n3(p*1.9+4.));return crat(p*2.1)*.16+crat(p*5.)*.17*q+crat(p*11.)*.12*(.3+q)+crat(p*24.)*.07+f3(p*8.)*.035;}
void main(){vec2 m=(vUv*2.-1.)*1.02;float r=dot(m,m);if(r>1.){gl_FragColor=vec4(0.);return;}
 vec3 n=vec3(m,sqrt(1.-r)),s=n+vec3(3.1,1.7,5.3);
 vec3 u=normalize(cross(vec3(0,1,.01),n)),v=cross(n,u);float e=.004,h=H(s);
 vec3 N=normalize(n-(u*(H(s+u*e)-h)+v*(H(s+v*e)-h))/e*.42);
 float mare=smoothstep(.46,.62,f3(s*1.55+f3(s*3.)*.5));
 vec3 ty=normalize(vec3(.18,-.72,.6));float a=atan(dot(n-ty,u),dot(n-ty,v)),dt=distance(n,ty);
 float ray=pow(n2(vec2(a*7.,2.)),3.)*exp(-dt*1.7)*1.1+exp(-dt*14.)*.5;
 vec3 alb=mix(vec3(.98,.9,.8),vec3(.52,.43,.42),mare*.92)*(.78+.42*f3(s*14.))+ray*.22;
 vec3 L=normalize(vec3(-.5,.42,.86));float d=max(dot(N,L),0.);
 float a1=smoothstep(1.,.965,r);
 gl_FragColor=vec4(alb*(pow(d,.8)*1.18+.025),a1);}` });
R.setRenderTarget(moonRT); R.render(full(moonMat), flat); R.setRenderTarget(null);

/* ---------- sky and sea ---------- */
const U = {
  res: { value: new T.Vector2() }, t: { value: 0 }, hz: { value: -.12 }, moon: { value: new T.Vector3(.35, .2, .2) }, cloud: { value: new T.Vector3(0, .1, .2) },
  star: { value: new T.Vector2() }, ptr: { value: new T.Vector2() }, rain: { value: .25 }, glow: { value: 1 }, flash: { value: 0 }, shoot: { value: 9 },
  tex: { value: moonRT.texture }, rip: { value: Array.from({ length: 8 }, () => new T.Vector3(0, 0, -99)) }
};
const sky = full(new T.ShaderMaterial({ uniforms: U, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: VERT, fragmentShader: NOISE + `
uniform vec2 res,star,ptr;uniform float t,hz,rain,glow,flash,shoot;uniform vec3 moon,cloud,rip[8];uniform sampler2D tex;
const float F=1.2;
vec3 grad(float y){y=max(y,0.);
 vec3 c=mix(vec3(1.,.55,.42),vec3(.86,.27,.36),smoothstep(0.,.13,y));
 c=mix(c,vec3(.46,.09,.27),smoothstep(.08,.34,y));return mix(c,vec3(.115,.022,.125),smoothstep(.25,.72,y));}
float puff(vec2 q){float s=-1.;
 s=max(s,.50-length((q-vec2(-.05,.12))*vec2(1.,1.05)));s=max(s,.40-length(q-vec2(.42,.02)));s=max(s,.36-length(q-vec2(-.48,-.02)));
 s=max(s,.25-length((q-vec2(.80,-.12))*vec2(.9,1.1)));s=max(s,.24-length((q-vec2(-.84,-.13))*vec2(.9,1.1)));
 s=min(s,(q.y+.34)*1.3);
 return s+.09+(fbm(q*3.2+vec2(t*.03,0.))-.48)*.42+(fbm(q*9.-vec2(t*.02,0.))-.48)*.2;}
float wave(vec2 w,float far){
 float h=.05*sin(w.y*1.5+t*.9+w.x*.35)+.035*sin(dot(w,vec2(1.3,2.1))+t*1.25);
 h+=(n2(w*1.7+vec2(t*.35,t*.5))-.5)*.13+(n2(w*4.1-vec2(t*.5,-t*.6))-.5)*.055*far+(n2(w*9.7+vec2(t*.8,t))-.5)*.022*far*far;
 for(int i=0;i<8;i++){float a=t-rip[i].z;if(a<5.){float d=distance(w,rip[i].xy)-a*1.1;h+=.05*exp(-a*.9)*exp(-abs(d)*3.5)*sin(d*15.);}}
 return h;}
void main(){
 vec2 p=(gl_FragCoord.xy-.5*res)/res.y;vec3 col;vec2 sp=p+ptr*vec2(.012,.008);
 vec2 mp=moon.xy;
 if(p.y>hz){
  float y=p.y-hz;col=grad(y);
  vec2 g=sp*res.y/3.2;vec2 id=floor(g);float s=h1(id);
  if(s>.9965){float b=(s-.9965)/.0035;col+=vec3(1.,.9,.85)*b*b*smoothstep(.12,.5,y)*exp(-dot(fract(g)-.5,fract(g)-.5)*14.)*(.65+.35*sin(t*(1.+b*3.)+s*900.));}
  vec2 q=sp-star;float d=length(q);
  col+=vec3(1.,.93,.88)*(exp(-d*330.)*2.2+.0016/(d+.004)*exp(-d*22.)+(exp(-abs(q.x)*900.)*exp(-abs(q.y)*48.)+exp(-abs(q.y)*900.)*exp(-abs(q.x)*48.))*(.6+.3*sin(t*2.3)));
  if(shoot<1.4){vec2 a=star,dir=normalize(vec2(.82,-.36));vec2 hd=a+dir*shoot*.95,v=sp-hd;float al=dot(v,-dir),pr=length(v+dir*al);
   col+=vec3(1.,.92,.85)*exp(-pr*700.)*step(0.,al)*exp(-al*7.)*(1.-shoot/1.4)*2.2;}
  vec2 m=(p+ptr*vec2(.018,.012)-mp)/moon.z;float md=length(m);
  col+=vec3(1.,.7,.58)*(.34*exp(-max(md-1.,0.)*1.5)+.16*exp(-max(md-1.,0.)*.45))*glow;
  if(md<1.02){vec4 k=texture2D(tex,m/2.04+.5);col=mix(col,k.rgb*vec3(1.05,.97,.9)*(.86+.2*glow)+grad(y)*.13,k.a);}
  vec2 c=vec2(sp.x*1.5+t*.006,y*5.2);float wr=n2(c*2.)*.6,n=fbm(c*1.5+wr),n1=y<.6?fbm((c+normalize(mp-p)*vec2(.12,.3))*1.5+wr):n;
  float den=smoothstep(.5,.82,n)*smoothstep(.0,.1,y)*(1.-smoothstep(.28,.6,y));
  col=mix(col,mix(vec3(.42,.1,.25),vec3(1.,.72,.62),clamp(.45+(n-n1)*3.+.4*exp(-md*.6),0.,1.)),den*.62);
  vec2 u=(p+ptr*vec2(.034,.02)-cloud.xy-vec2(sin(t*.12)*.012,0.))/cloud.z;
  if(abs(u.x)<1.5&&abs(u.y)<1.){float e=puff(u),al=smoothstep(.0,.2,e);
   if(al>0.){vec2 l=normalize(mp-cloud.xy+vec2(0.,.12));float e1=puff(u+l*.16),e2=puff(u+l*.38);
    float li=clamp(.62+(e-e1)*1.5+(e-e2)*.8,0.,1.);
    vec3 cc=mix(vec3(.50,.20,.33),vec3(1.,.93,.88),smoothstep(.1,.95,li*(.72+.36*smoothstep(-.4,.5,u.y))));
    cc+=vec3(1.,.8,.7)*(1.-al)*.35+vec3(.9,.85,1.)*flash*exp(-dot(u,u)*2.5);
    col=mix(col,cc,al*.97);}}
  col+=vec3(1.,.42,.3)*exp(-y*24.)*.16;
 }else{
  float d=1./max(hz-p.y,.002);vec2 w=vec2((p.x)*d+ptr.x*.35,-F*d);
  float far=1./(1.+d*.05);vec2 e=vec2(.012+d*.0035,0.);
  float h=wave(w,far);vec3 n=normalize(vec3(-(wave(w+e.xy,far)-h)/e.x,1.,-(wave(w+e.yx,far)-h)/e.x)*vec3(far,1.,far));
  vec3 rd=normalize(vec3(p.x,p.y-hz,-F)),r=reflect(rd,n);r.y=abs(r.y)+.01;
  float fr=.05+.95*pow(1.-max(dot(-rd,n),0.),4.);
  vec3 ml=normalize(vec3(mp.x,max(mp.y-hz,.02),-F));
  vec3 rc=grad(r.y/max(-r.z,.15)*F*.85);
  col=mix(vec3(.20,.018,.095)+vec3(.35,.05,.13)*max(h*4.,0.),rc*.9,clamp(fr,0.,1.));
  float md=max(dot(r,ml),0.);
  col+=vec3(1.,.8,.66)*(pow(md,900.)*5.+pow(md,120.)*.75+pow(md,14.)*.14)*glow*smoothstep(-.1,.12,mp.y-hz);
  col=mix(col,grad(0.)*.93,smoothstep(26.,170.,d)*.8);
 }
 vec2 rq=p-cloud.xy;float zone=smoothstep(cloud.z*1.0,cloud.z*.55,abs(rq.x))*smoothstep(0.,-.12,rq.y+cloud.z*.2)*smoothstep(hz-.05,hz+.03,p.y);
 zone=max(zone*min(rain*2.2,1.),smoothstep(.45,1.,rain));
 if(zone>.01){float a=0.;for(int i=0;i<3;i++){float k=float(i),N=70.+k*46.;vec2 q=vec2((p.x+p.y*.06)*N,p.y*(3.2+k)+t*(3.4-k*.5));float c=floor(q.x),j=h1(vec2(c,k));q.y+=j*17.;
   float o=h1(vec2(c,floor(q.y)+k*9.)),f=fract(q.y);a+=step(.45,o)*smoothstep(.5,.0,abs(fract(q.x)-.5))*smoothstep(.0,.05,f)*smoothstep(.42,.05,f)*(.5-k*.11);}
  col+=vec3(1.,.86,.82)*a*zone*.75;}
 col*=1.-.22*dot(p*vec2(res.y/res.x,1.),p*vec2(res.y/res.x,1.))*2.;
 col+=(h1(gl_FragCoord.xy+fract(t))-.5)/170.;
 gl_FragColor=vec4(pow(clamp(col,0.,1.),vec3(.96)),1.);}` }));

/* ---------- things made of petals ---------- */
const world = new T.Scene(), cam = new T.PerspectiveCamera();
cam.position.y = 1;
const envS = new T.Scene();
envS.add(new T.Mesh(new T.SphereGeometry(10, 24, 16), new T.ShaderMaterial({ side: T.BackSide, vertexShader: 'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'varying vec3 v;void main(){vec3 c=mix(vec3(1.,.42,.36),vec3(.22,.04,.17),smoothstep(0.,.8,v.y));c=mix(c,vec3(.2,.02,.08),smoothstep(0.,-.3,v.y));c+=vec3(9.,7.,5.5)*smoothstep(.93,.97,dot(v,normalize(vec3(.4,.6,-.5))));gl_FragColor=vec4(c,1.);}' })));
world.environment = new T.PMREMGenerator(R).fromScene(envS, .02).texture;
const key = new T.DirectionalLight(0xffe0cc, 2.6), front = new T.DirectionalLight(0xffc4b4, 2.1);
front.position.set(-2, 3, 4); world.add(key, front);

const petalG = new T.PlaneGeometry(1, 1, 8, 10), pp = petalG.attributes.position, pc = [];
for (let i = 0; i < pp.count; i++) {
  const x = pp.getX(i) * 2, v = pp.getY(i) + .5, wide = Math.pow(Math.sin(Math.PI * Math.min(.985, .1 + v * .86)), .62) * (.42 + .5 * v);
  const notch = v > .85 ? -(1 - Math.min(1, Math.abs(x) * 2.4)) * .06 : 0;
  pp.setXYZ(i, x * wide * .62, v + notch - x * x * .1 * v, .3 * x * x * wide + .28 * v * v - (v > .75 ? (v - .75) * (v - .75) * 3.2 : 0));
  const s = .52 + .48 * v; pc.push(s, s * (.85 + .15 * v), s * (.85 + .15 * v));
}
petalG.setAttribute('color', new T.Float32BufferAttribute(pc, 3)); petalG.computeVertexNormals();
const petalM = new T.MeshPhysicalMaterial({ vertexColors: true, side: T.DoubleSide, roughness: .55, sheen: 1, sheenRoughness: .5, sheenColor: new T.Color(0xff7a90), envMapIntensity: .8 });
const reds = [0xb3122e, 0xd4204a, 0xe8486c, 0x8f0c26, 0xf07a90], O = new T.Object3D(), C = new T.Color();
const swell = (x, z, t) => .05 * Math.sin(z * 1.5 + t * .9 + x * .35) + .035 * Math.sin(x * 1.3 + z * 2.1 + t * 1.25);

// whole roses: petals wound outward from a tight bud
const nR = small ? 6 : 10, per = 34, roseI = new T.InstancedMesh(petalG, petalM, nR * per), roses = [];
const roseLocal = Array.from({ length: per }, (_, i) => {
  const k = i / (per - 1), o = new T.Object3D(), an = i * 2.39996, r = .015 + .1 * k; o.rotation.order = 'YXZ';
  o.rotation.set(-(.02 + 1.28 * Math.pow(k, 1.35)), an + Math.PI, 0);
  o.position.set(Math.sin(an) * r, .05 - .05 * k, Math.cos(an) * r);
  o.scale.setScalar(.3 + .28 * k); o.scale.x *= 1.1; o.updateMatrix(); return o.matrix.clone();
});
// petals on the water, and petals in the air
const nF = small ? 170 : 380, floatI = new T.InstancedMesh(petalG, petalM, nF), floats = [];
const nA = small ? 34 : 64, airI = new T.InstancedMesh(petalG, petalM, nA), airs = [];
for (const m of [roseI, floatI, airI]) { m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage); world.add(m); }

/* ---------- the red fish ---------- */
const fish = new T.Group(), bends = [];
const skin = document.createElement('canvas'); skin.width = 1024; skin.height = 512;
{ // u runs nose to tail, v runs around the body; back is at the middle
  const g = skin.getContext('2d'), l = g.createLinearGradient(0, 0, 0, 512);
  [[0, '#f7b79c'], [.1, '#ee7a55'], [.22, '#d41f1c'], [.4, '#b00716'], [.5, '#5f0210'], [.6, '#b00716'], [.78, '#d41f1c'], [.9, '#ee7a55'], [1, '#f7b79c']].forEach(s => l.addColorStop(...s));
  g.fillStyle = l; g.fillRect(0, 0, 1024, 512);
  for (let x = 250, c = 0; x < 960; x += 17, c++) for (let y = -10; y < 520; y += 26) {
    const yy = y + (c % 2) * 13; g.beginPath(); g.arc(x, yy, 15, -1.45, 1.45);
    g.strokeStyle = 'rgba(70,0,12,.42)'; g.lineWidth = 2; g.stroke();
    g.beginPath(); g.arc(x - 3, yy, 12, -1.1, .4); g.strokeStyle = 'rgba(255,205,175,.36)'; g.lineWidth = 2.5; g.stroke();
  }
  for (const s of [-1, 1]) {
    g.strokeStyle = 'rgba(80,0,12,.6)'; g.lineWidth = 6; g.beginPath(); g.ellipse(190, 256 + s * 128, 46, 84, 0, -1.4, 1.4); g.stroke();
  }
}
const skinT = new T.CanvasTexture(skin); skinT.colorSpace = T.SRGBColorSpace; skinT.anisotropy = 4;
const prof = u => .195 * Math.pow(Math.sin(Math.PI * Math.pow(u * .97 + .004, .64)), .92) + .03 * u;
const add = (geo, mat) => { const m = new T.Mesh(geo, mat); bends.push([geo.attributes.position, geo.attributes.position.array.slice()]); fish.add(m); return m; };
{
  const a = 26, b = 48, pos = [], uv = [], ix = [];
  for (let i = 0; i <= b; i++) for (let j = 0; j <= a; j++) {
    const u = i / b, th = j / a * Math.PI * 2, r = prof(u), cy = -Math.cos(th);
    pos.push(.5 - u, cy * r * (cy < 0 ? .92 : 1), Math.sin(th) * r * .56); uv.push(u, 1 - j / a);
    if (i < b && j < a) { const q = i * (a + 1) + j; ix.push(q, q + 1, q + a + 1, q + 1, q + a + 2, q + a + 1); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
  add(g, new T.MeshPhysicalMaterial({ map: skinT, roughness: .32, metalness: .12, clearcoat: 1, clearcoatRoughness: .12, side: T.DoubleSide, envMapIntensity: .6 }));
  const fc = document.createElement('canvas'); fc.width = fc.height = 256; const x = fc.getContext('2d');
  x.fillStyle = '#e2361f'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 256; i += 9) { x.strokeStyle = i % 2 ? 'rgba(110,0,14,.55)' : 'rgba(255,190,150,.5)'; x.lineWidth = 3; x.beginPath(); x.moveTo(256, 128 + (i - 128) * .3); x.lineTo(0, i); x.stroke(); }
  const ft = new T.CanvasTexture(fc); ft.colorSpace = T.SRGBColorSpace;
  const fin = new T.MeshPhysicalMaterial({ map: ft, transparent: true, opacity: .88, side: T.DoubleSide, roughness: .35, clearcoat: .7, emissive: 0x5a0a08 });
  const shape = (pts, z = 0, tilt = 0) => {
    const s = new T.Shape(); s.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) s.quadraticCurveTo(...pts[i]);
    const g = new T.ShapeGeometry(s, 14), p = g.attributes.position, u = g.attributes.uv; g.computeBoundingBox(); const B = g.boundingBox;
    for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i); u.setXY(i, (X - B.min.x) / (B.max.x - B.min.x), (Y - B.min.y) / (B.max.y - B.min.y)); if (z) p.setXYZ(i, X, Y, z + Math.sign(z) * Math.abs(Y + .05) * tilt); }
    g.computeVertexNormals(); add(g, fin);
  };
  shape([[-.44, 0], [-.6, .06, -.86, .3], [-.76, .1, -.71, 0], [-.76, -.1, -.86, -.27], [-.6, -.06, -.44, 0]]);
  shape([[.14, .17], [.08, .36, -.1, .33], [-.12, .22, -.27, .12], [-.05, .17, .14, .17]]);
  shape([[-.12, -.13], [-.2, -.27, -.3, -.24], [-.27, -.14, -.3, -.07], [-.2, -.09, -.12, -.13]]);
  for (const s of [-1, 1]) shape([[.2, -.06], [.1, -.27, -.04, -.25], [.02, -.14, .13, -.04], [.17, -.04, .2, -.06]], s * .1, .7);
  const white = new T.MeshPhysicalMaterial({ color: 0xffdf9a, roughness: .15, clearcoat: 1 }), black = new T.MeshPhysicalMaterial({ color: 0x060205, roughness: .05, clearcoat: 1 });
  for (const s of [-1, 1]) for (const [r, z, m] of [[.024, .062, white], [.016, .076, black]]) { const e = new T.Mesh(new T.SphereGeometry(r, 16, 12), m); e.position.set(.375, .035, s * z); fish.add(e); }
}
R.localClippingEnabled = true;
const surface = [new T.Plane(new T.Vector3(0, 1, 0), .01)]; fish.traverse(o => { if (o.material) o.material.clippingPlanes = surface; });
fish.visible = false; world.add(fish);
const nS = 150, spG = new T.BufferGeometry(), spP = new Float32Array(nS * 3).fill(-50), spV = Array.from({ length: nS }, () => [0, 0, 0]);
spG.setAttribute('position', new T.BufferAttribute(spP, 3));
const drop = document.createElement('canvas'); drop.width = drop.height = 64; { const g = drop.getContext('2d'), l = g.createRadialGradient(27, 25, 2, 32, 32, 30); l.addColorStop(0, '#fff'); l.addColorStop(.35, 'rgba(255,220,205,.75)'); l.addColorStop(1, 'rgba(255,170,160,0)'); g.fillStyle = l; g.fillRect(0, 0, 64, 64); }
const splash = new T.Points(spG, new T.PointsMaterial({ map: new T.CanvasTexture(drop), size: .06, transparent: true, depthWrite: false })); splash.frustumCulled = false; world.add(splash);

/* ---------- layout: one picture, arranged for wide and for tall screens ---------- */
let W = 1, H = 1, asp = 1, tall = false, pr = Math.min(devicePixelRatio, 1.5), sharp = small ? .7 : .8, jump = { x: 1, z: -4.4 }, moonY = .2, spB = 0;
const skyRT = new T.WebGLRenderTarget(4, 4, { depthBuffer: false }), back = full(new T.ShaderMaterial({ uniforms: { m: { value: skyRT.texture } }, depthTest: false, depthWrite: false, vertexShader: VERT, fragmentShader: 'varying vec2 vUv;uniform sampler2D m;void main(){gl_FragColor=vec4(texture2D(m,vUv).rgb,1.);}' }));
const sizeSky = () => { R.getDrawingBufferSize(U.res.value).multiplyScalar(sharp).floor(); skyRT.setSize(U.res.value.x, U.res.value.y); };
const btn = c => head.querySelector('.' + c);
const place = (c, x, y, w, h) => { const s = btn(c).style; s.left = (x / asp + .5) * 100 + '%'; s.top = (.5 - y) * 100 + '%'; s.width = w * H + 'px'; s.height = h * H + 'px'; };
function layout() {
  W = head.clientWidth; H = head.clientHeight; asp = W / H; tall = asp < .95 || W <= 760; head.classList.toggle('tall', tall);
  R.setPixelRatio(pr); R.setSize(W, H, false); sizeSky();
  const h = U.hz.value = tall ? -.2 : -.14, e = asp / 2;
  const mr = tall ? Math.min(.125, asp * .235) : Math.min(.235, asp * .15), mx = tall ? e - mr * 1.18 : e * .56; moonY = tall ? .5 - mr - .035 : .215;
  U.moon.value.set(mx, moonY, mr);
  const cz = tall ? Math.min(.105, asp * .2) : Math.min(.165, asp * .11), cx = tall ? -e + cz * 1.25 : e * .06, cy = tall ? .2 : .2; U.cloud.value.set(cx, cy, cz);
  U.star.value.set(tall ? -e + .1 : -e * .72, tall ? .425 : .385);
  const M = cam.projectionMatrix.elements; M.fill(0); const n = .1, f = 100;
  M[0] = 2 * F / asp; M[5] = 2 * F; M[9] = -2 * h; M[10] = -(f + n) / (f - n); M[11] = -1; M[14] = -2 * f * n / (f - n);
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  const fx = tall ? e * .5 : e * .58; jump = { x: fx * 4.4 / F, z: -4.4 };
  key.position.set(mx * 6, 4.5, -3.2);
  place('moon', mx, moonY, mr * 2, mr * 2); place('cloud', cx, cy, cz * 2.3, cz * 1.25);
  place('rain', cx, tall ? .095 : cy - cz * 1.45, cz * 1.7, tall ? .07 : cz * 1.6); place('star', U.star.value.x, U.star.value.y - .012, .17, .08);
  place('fish', fx, h - (tall ? .055 : .06), tall ? .2 : .3, tall ? .13 : .2); place('roses', tall ? -e + .19 : e * .45, tall ? -.465 : -.45, .34, .06);
  spB = e;
  roses.length = floats.length = airs.length = 0;
  const spread = (d, m = 1.15) => rnd(-e, e) * m * d / F;
  for (let i = 0; i < nR; i++) { const d = 1.95 + 3.4 * Math.pow(i / nR, 1.2) + rnd(0, .3); let x = spread(d, .95); if (!tall && x < -e * .1 * d / F && i < 5) x = -x; roses.push({ x, z: -d, r: rnd(0, 6), s: rnd(.36, .5) * (tall ? .82 : 1), tilt: rnd(-.12, .3) }); }
  for (let i = 0; i < nF; i++) { const d = 1.85 + 11 * Math.pow(Math.random(), 1.9); floats.push({ x: spread(d), z: -d, r: rnd(0, 6), s: rnd(.1, .2), p: rnd(0, 6), q: rnd(-.25, .25) }); }
  for (let i = 0; i < nA; i++) airs.push(newAir({}, true));
  for (const [m, count] of [[roseI, nR * per], [floatI, nF], [airI, nA]]) {
    for (let i = 0; i < count; i++) { C.set(m === roseI ? reds[[1, 0, 2, 1, 3][Math.floor(i / per) % 5]] : reds[Math.floor(Math.random() * 5)]); m.setColorAt(i, C); }
    m.instanceColor.needsUpdate = true;
  }
}
function newAir(a, any) {
  const d = rnd(3, 7.5); return Object.assign(a, { x: rnd(-spB, spB) * 1.2 * d / F, y: any ? rnd(0, 1 + d * .6) : 1 + d * .62 / F * 1.1, z: -d, s: rnd(.09, .17), a: rnd(0, 6), b: rnd(0, 6), w: rnd(.6, 1.6), vy: 0, vx: 0 });
}

/* ---------- touch ---------- */
let time = 0, ri = 0, leap = -1, wet = false, nextLeap = 3.5, rainTo = .25, rainEnd = 0, playing = false, want = { x: 0, y: 0 }, lastRip = 0;
const ripple = (x, z) => { U.rip.value[ri++ % 8].set(x, z, time); };
const water = e => { const b = head.getBoundingClientRect(), x = (e.clientX - b.left - W / 2) / H, y = .5 - (e.clientY - b.top) / H, k = U.hz.value - y; if (k > .015) ripple(x / k + U.ptr.value.x * .35, -F / k); };
function burst(x, y, z) { for (let k = 0; k < nS; k++) { spP.set([x + rnd(-.12, .12), y, z + rnd(-.08, .08)], k * 3); spV[k] = [rnd(-.8, .8), rnd(.7, 2.5), rnd(-.5, .5)]; } }
const jumpNow = () => { if (leap < 0) { leap = 0; ripple(jump.x + .95, jump.z); burst(jump.x + .95, 0, jump.z); } };
const petals = () => airs.forEach(a => { newAir(a, true); a.y = rnd(-.2, .3); a.vy = rnd(1.6, 3.6); a.vx = rnd(-.6, .6); });
const act = { moon: () => { U.glow.value = 1.9; }, cloud: () => { U.flash.value = 1; rainTo = 1; rainEnd = time + 7; }, star: () => { U.shoot.value = 0; }, fish: jumpNow, roses: petals };
act.rain = act.cloud;
if (!calm) {
  head.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.id === 'all') return petals(); for (const k in act) if (b.classList.contains(k)) act[k](); });
  head.addEventListener('pointerdown', e => { if (!e.target.closest('button')) water(e); });
  head.addEventListener('pointermove', e => { want = { x: e.clientX / innerWidth * 2 - 1, y: 1 - e.clientY / innerHeight * 2 }; if (performance.now() - lastRip > 170 && !e.target.closest('button')) { lastRip = performance.now(); water(e); } });
}
const au = document.getElementById('au');
au.addEventListener('play', () => playing = true); au.addEventListener('pause', () => playing = false);

/* ---------- every frame ---------- */
const rm = new T.Matrix4();
function step(dt) {
  time += dt; const t = U.t.value = time, P = U.ptr.value;
  P.x += (want.x - P.x) * Math.min(1, dt * 2.5); P.y += (want.y - P.y) * Math.min(1, dt * 2.5); cam.position.x = P.x * .35;
  const rise = calm ? 1 : 1 - Math.pow(1 - Math.min(1, (t + .9) / 4.5), 3), lo = U.hz.value - U.moon.value.z; U.moon.value.y = lo + (moonY - lo) * rise;
  if (t > rainEnd) rainTo = .25;
  U.glow.value += ((playing ? 1.18 + .1 * Math.sin(t * 2) : 1) - U.glow.value) * dt * .8;
  U.rain.value += (rainTo - U.rain.value) * dt * 1.3; U.flash.value *= Math.exp(-dt * 2.2); U.shoot.value += dt;
  roses.forEach((r, i) => {
    const y = swell(r.x, r.z, t); O.position.set(r.x, y + .015, r.z); O.rotation.set(r.tilt + .06 * Math.sin(t * .9 + i), r.r + t * .03, .06 * Math.cos(t * .8 + i * 2)); O.scale.setScalar(r.s); O.updateMatrix();
    for (let k = 0; k < per; k++) roseI.setMatrixAt(i * per + k, rm.multiplyMatrices(O.matrix, roseLocal[k]));
  });
  floats.forEach((f, i) => { O.position.set(f.x + .05 * Math.sin(t * .3 + f.p), swell(f.x, f.z, t) + .004, f.z); O.rotation.set(-1.5 + f.q + .1 * Math.sin(t + f.p), 0, f.r + .1 * Math.sin(t * .4 + f.p)); O.scale.setScalar(f.s); O.updateMatrix(); floatI.setMatrixAt(i, O.matrix); });
  airs.forEach((a, i) => {
    a.vy += (-.24 - a.vy) * dt * 1.1; a.vx *= 1 - dt * .7; a.y += (a.vy - (playing ? .06 : 0)) * dt; a.x += (.14 + a.vx + .22 * Math.sin(t * a.w + a.a)) * dt; a.a += dt * a.w; a.b += dt * a.w * .7;
    if (a.y < 0 && a.vy < 0) { if (a.z > -4 && Math.random() < .4) ripple(a.x, a.z); newAir(a); }
    O.position.set(a.x, a.y, a.z); O.rotation.set(a.a, a.b, Math.sin(a.a)); O.scale.setScalar(a.s); O.updateMatrix(); airI.setMatrixAt(i, O.matrix);
  });
  roseI.instanceMatrix.needsUpdate = floatI.instanceMatrix.needsUpdate = airI.instanceMatrix.needsUpdate = true;
  if (!calm && t > nextLeap) { nextLeap = t + rnd(7, 11); jumpNow(); }
  fish.visible = leap >= 0;
  if (leap >= 0) { // swims right to left: the model's nose points along +x, so it is turned round
    leap += dt / 1.75; const s = Math.min(leap, 1), up = 4 * (tall ? 1.3 : 1.45), k = tall ? .68 : 1.15, span = tall ? 1.5 : 2.1;
    fish.position.set(jump.x + span / 2 - span * s, -.35 + up * s * (1 - s), jump.z); fish.scale.setScalar(k);
    fish.rotation.set(0, Math.PI + .25 * Math.sin(t * 2), Math.atan2(up * (1 - 2 * s), span) * .82, 'YXZ');
    for (const [p, o] of bends) { const a = p.array; for (let i = 0; i < a.length; i += 3) { const u = .5 - o[i]; a[i + 2] = o[i + 2] + .1 * u * u * Math.sin(u * 4 - t * 13); } p.needsUpdate = true; }
    if (leap > .92 && !wet) { wet = true; ripple(jump.x - span / 2, jump.z); ripple(jump.x - span / 2 + .1, jump.z + .1); burst(jump.x - span / 2, 0, jump.z); }
    if (leap >= 1) { leap = -1; wet = false; }
  }
  for (let i = 0; i < nS; i++) { const v = spV[i]; if (spP[i * 3 + 1] < -.3) { spP[i * 3 + 1] = -50; continue; } v[1] -= 5.2 * dt; for (let k = 0; k < 3; k++) spP[i * 3 + k] += v[k] * dt; }
  spG.attributes.position.needsUpdate = true;
}
const draw = () => { R.setRenderTarget(skyRT); R.render(sky, flat); R.setRenderTarget(null); R.clear(); R.render(back, flat); R.clearDepth(); R.render(world, cam); };
let seen = true, last = 0, slow = 0, count = 0;
new IntersectionObserver(e => { seen = e[0].isIntersecting; }).observe(head);
new ResizeObserver(() => { if (head.clientWidth !== W || Math.abs(head.clientHeight - H) > 1) { layout(); if (calm) { step(0); draw(); } } }).observe(head);
let gone = false;
function loop(now) {
  if (gone) return; requestAnimationFrame(loop); if (!seen) { last = now; return; }
  const raw = now - last; last = now; step(Math.min(raw / 1000, .05)); draw();
  // keep it smooth: soften the picture a little on slower phones
  if (raw < 250) { slow += raw; if (++count === 45) { if (slow / 45 > 24) { if (sharp > .45) { sharp *= .82; sizeSky(); } else if (pr > 1) { pr = 1; layout(); } } slow = count = 0; } }
}
head.classList.add('live'); head.prepend(canvas); layout();
window.birthdayScene = { step, draw, act, info: () => ({ pr, sharp, W, H, time }), R };
if (calm) { step(6); draw(); } else requestAnimationFrame(n => { last = n; loop(n); });
canvas.addEventListener('webglcontextlost', () => { gone = true; head.classList.remove('live'); canvas.remove(); for (const k in act) btn(k).removeAttribute('style'); });
})();
