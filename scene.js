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
 vec3 N=normalize(n-(u*(H(s+u*e)-h)+v*(H(s+v*e)-h))/e*.2);
 float mare=smoothstep(.46,.62,f3(s*1.55+f3(s*3.)*.5));
 vec3 ty=normalize(vec3(.18,-.72,.6));float a=atan(dot(n-ty,u),dot(n-ty,v)),dt=distance(n,ty);
 float ray=pow(n2(vec2(a*7.,2.)),3.)*exp(-dt*1.7)*1.1+exp(-dt*14.)*.5;
 vec3 alb=mix(vec3(.98,.9,.8),vec3(.52,.43,.42),mare*.92)*(.78+.42*f3(s*14.))+ray*.22;
 // a young moon: L.z = -.6 lights (1-.6)/2 = 20% of the face, on the side turned to the sunset
 vec3 L=normalize(vec3(.72,-.35,-.6));float d=max(dot(N,L),0.)*smoothstep(-.02,.05,dot(n,L));
 float a1=smoothstep(1.,.965,r);
 gl_FragColor=vec4(alb*(pow(d,.55)*1.5+.035)*a1,a1);}` });
R.setRenderTarget(moonRT); R.render(full(moonMat), flat); R.setRenderTarget(null);

/* ---------- sky and sea ---------- */
const U = {
  res: { value: new T.Vector2() }, t: { value: 0 }, hz: { value: -.12 }, moon: { value: new T.Vector3(.35, .2, .2) }, cloud: { value: new T.Vector3(0, .1, .2) }, clouds: { value: [new T.Vector4(), new T.Vector4(), new T.Vector4()] },
  star: { value: new T.Vector2() }, ptr: { value: new T.Vector2() }, rain: { value: .25 }, glow: { value: 1 }, flash: { value: 0 }, shoot: { value: 9 },
  tex: { value: moonRT.texture }, rip: { value: Array.from({ length: 8 }, () => new T.Vector3(0, 0, -99)) }
};
const sky = full(new T.ShaderMaterial({ uniforms: U, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: VERT, fragmentShader: NOISE + `
uniform vec2 res,star,ptr;uniform float t,hz,rain,glow,flash,shoot;uniform vec3 moon,cloud,rip[8];uniform vec4 clouds[3];uniform sampler2D tex;
const float F=1.2;
vec3 grad(float y){y=max(y,0.);
 vec3 c=mix(vec3(.13,.17,.29),vec3(.075,.10,.21),smoothstep(0.,.13,y));
 c=mix(c,vec3(.035,.048,.125),smoothstep(.08,.34,y));return mix(c,vec3(.012,.016,.05),smoothstep(.25,.72,y));}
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
  // the Milky Way, leaning across the sky
  vec2 b0=mat2(.8,-.6,.6,.8)*(sp-vec2(-.12,.2));float dust=fbm(b0*vec2(3.,5.)+7.),mw=exp(-b0.y*b0.y*26.)*smoothstep(.05,.35,y);
  col+=mix(vec3(.07,.09,.19),vec3(.21,.17,.22),dust)*mw*smoothstep(.28,.72,dust);vec3 bg=col;
  vec2 g=sp*res.y/3.2;vec2 id=floor(g);float s=h1(id);
  float s0=.9925-.006*mw;if(s>s0){float b=(s-s0)/(1.-s0);col+=mix(vec3(.75,.85,1.),vec3(1.,.9,.78),fract(s*7919.))*(.28+1.5*b*b)*smoothstep(.02,.3,y)*exp(-dot(fract(g)-.5,fract(g)-.5)*14.)*(.65+.35*sin(t*(1.+b*3.)+s*900.));}
  vec2 q=sp-star;float d=length(q);
  col+=vec3(1.,.93,.88)*(exp(-d*330.)*2.2+.0016/(d+.004)*exp(-d*22.)+(exp(-abs(q.x)*900.)*exp(-abs(q.y)*48.)+exp(-abs(q.y)*900.)*exp(-abs(q.x)*48.))*(.6+.3*sin(t*2.3)));
  if(shoot<1.4){vec2 a=star,dir=normalize(vec2(.82,-.36));vec2 hd=a+dir*shoot*.95,v=sp-hd;float al=dot(v,-dir),pr=length(v+dir*al);
   col+=vec3(1.,.92,.85)*exp(-pr*700.)*step(0.,al)*exp(-al*7.)*(1.-shoot/1.4)*2.2;}
  vec2 m=(p+ptr*vec2(.018,.012)-mp)/moon.z;float md=length(m);
  // the air glows in front of the moon, so its light is added to the sky and its dark side stays sky
  if(md<1.02){vec4 k=texture2D(tex,m/2.04+.5);col=mix(col,bg,k.a)+k.rgb*vec3(1.05,.97,.9)*(.86+.2*glow);}
  float gd=length(m-vec2(.62,-.3));
  col+=vec3(.62,.72,1.)*(.1*exp(-gd*.9)+.045*exp(-gd*.3))*glow;
  vec2 c=vec2(sp.x*1.5+t*.006,y*5.2);float wr=n2(c*2.)*.6,n=fbm(c*1.5+wr),n1=y<.6?fbm((c+normalize(mp-p)*vec2(.12,.3))*1.5+wr):n;
  float den=smoothstep(.5,.82,n)*smoothstep(.0,.1,y)*(1.-smoothstep(.28,.6,y));
  col=mix(col,mix(vec3(.035,.045,.10),vec3(.19,.23,.36),clamp(.45+(n-n1)*3.+.4*exp(-md*.6),0.,1.)),den*.62);
  float ex=.5*res.x/res.y+cloud.z*1.6;
  for(int i=0;i<3;i++){vec4 k=clouds[i];vec2 kc=vec2(mod(k.x+t*k.w+ex,2.*ex)-ex,k.y);
   vec2 u=(p+ptr*vec2(.024,.014)-kc)/k.z*vec2(i==1?-1.:i==2?1.25:1.,i==2?1.15:1.);
   if(abs(u.x)<1.5&&abs(u.y)<1.){float e=puff(u),al=smoothstep(.0,.24,e);
    if(al>0.){vec2 l=normalize(mp-kc+vec2(0.,.12))*vec2(i==1?-1.:1.,1.);float e1=puff(u+l*.18);
     float li=clamp(.6+(e-e1)*1.6,0.,1.);
     vec3 cc=mix(vec3(.055,.07,.15),vec3(.44,.49,.64),smoothstep(.1,.95,li*(.7+.3*smoothstep(-.4,.5,u.y))));
     col=mix(col,cc,al*.82);}}}
  vec2 u=(p+ptr*vec2(.034,.02)-cloud.xy-vec2(sin(t*.12)*.012,0.))/cloud.z;
  if(abs(u.x)<1.5&&abs(u.y)<1.){float e=puff(u),al=smoothstep(.0,.2,e);
   if(al>0.){vec2 l=normalize(mp-cloud.xy+vec2(0.,.12));float e1=puff(u+l*.16),e2=puff(u+l*.38);
    float li=clamp(.62+(e-e1)*1.5+(e-e2)*.8,0.,1.);
    vec3 cc=mix(vec3(.09,.11,.21),vec3(.78,.82,.93),smoothstep(.1,.95,li*(.72+.36*smoothstep(-.4,.5,u.y))));
    cc+=vec3(.35,.42,.6)*(1.-al)*.25+vec3(.9,.85,1.)*flash*exp(-dot(u,u)*2.5);
    col=mix(col,cc,al*.97);}}
  col+=vec3(.35,.45,.65)*exp(-y*24.)*.1;
 }else{
  float d=1./max(hz-p.y,.002);vec2 w=vec2((p.x)*d+ptr.x*.35,-F*d);
  float far=1./(1.+d*.05);vec2 e=vec2(.012+d*.0035,0.);
  float h=wave(w,far);vec3 n=normalize(vec3(-(wave(w+e.xy,far)-h)/e.x,1.,-(wave(w+e.yx,far)-h)/e.x)*vec3(far,1.,far));
  vec3 rd=normalize(vec3(p.x,p.y-hz,-F)),r=reflect(rd,n);r.y=abs(r.y)+.01;
  float fr=.05+.95*pow(1.-max(dot(-rd,n),0.),4.);
  vec3 ml=normalize(vec3(mp.x,max(mp.y-hz,.02),-F));
  vec3 rc=grad(r.y/max(-r.z,.15)*F*.85);
  col=mix(vec3(.008,.014,.038)+vec3(.03,.05,.11)*max(h*4.,0.),rc*.9,clamp(fr,0.,1.));
  float md=max(dot(r,ml),0.);
  col+=vec3(.5,.56,.66)*(pow(md,1400.)*1.3+pow(md,160.)*.38+pow(md,14.)*.08)*glow*smoothstep(-.1,.12,mp.y-hz);
  col=mix(col,grad(0.)*.93,smoothstep(26.,170.,d)*.8);
 }
 vec2 rq=p-cloud.xy;float zone=smoothstep(cloud.z*1.0,cloud.z*.55,abs(rq.x))*smoothstep(0.,-.12,rq.y+cloud.z*.2)*smoothstep(hz-.05,hz+.03,p.y);
 zone=max(zone*min(rain*2.2,1.),smoothstep(.45,1.,rain));
 if(zone>.01){float a=0.;for(int i=0;i<3;i++){float k=float(i),N=70.+k*46.;vec2 q=vec2((p.x+p.y*.06)*N,p.y*(3.2+k)+t*(3.4-k*.5));float c=floor(q.x),j=h1(vec2(c,k));q.y+=j*17.;
   float o=h1(vec2(c,floor(q.y)+k*9.)),f=fract(q.y);a+=step(.45,o)*smoothstep(.5,.0,abs(fract(q.x)-.5))*smoothstep(.0,.05,f)*smoothstep(.42,.05,f)*(.5-k*.11);}
  col+=vec3(.7,.8,1.)*a*zone*.5;}
 col*=1.-.22*dot(p*vec2(res.y/res.x,1.),p*vec2(res.y/res.x,1.))*2.;
 col+=(h1(gl_FragCoord.xy+fract(t))-.5)/170.;
 gl_FragColor=vec4(pow(clamp(col,0.,1.),vec3(.96)),1.);}` }));

/* ---------- things made of petals ---------- */
const world = new T.Scene(), cam = new T.PerspectiveCamera();
cam.position.y = 1;
const envS = new T.Scene();
envS.add(new T.Mesh(new T.SphereGeometry(10, 24, 16), new T.ShaderMaterial({ side: T.BackSide, vertexShader: 'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'varying vec3 v;void main(){vec3 c=mix(vec3(.34,.36,.52),vec3(.05,.06,.14),smoothstep(0.,.8,v.y));c=mix(c,vec3(.04,.04,.09),smoothstep(0.,-.3,v.y));c+=vec3(6.5,7.,8.)*smoothstep(.93,.97,dot(v,normalize(vec3(.4,.6,-.5))));gl_FragColor=vec4(c,1.);}' })));
world.environment = new T.PMREMGenerator(R).fromScene(envS, .02).texture;
const key = new T.DirectionalLight(0xd3deff, 2.4), front = new T.DirectionalLight(0xffd6cc, 1.6);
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

/* ---------- the red parrot fish: deep round body, humped back, small beak, golden eyes, trailing fins ---------- */
const fish = new T.Group(), bends = [];
const add = (geo, mat) => { const m = new T.Mesh(geo, mat); bends.push([geo.attributes.position, geo.attributes.position.array.slice()]); fish.add(m); return m; };
{
  // side outline, nose to tail: [along, back, belly, half thickness]
  const P = [[0, 0, -.045, .014], [.03, .056, -.086, .05], [.09, .136, -.14, .088], [.17, .206, -.184, .113], [.24, .238, -.206, .122], [.31, .284, -.23, .133], [.42, .326, -.25, .14], [.55, .314, -.24, .127], [.7, .232, -.182, .09], [.82, .144, -.118, .055], [.92, .1, -.08, .033], [1, .1, -.08, .014]];
  const body = (u, k) => {
    let i = 0; while (i < P.length - 2 && u > P[i + 1][0]) i++;
    const sl = j => { const a = P[Math.max(j - 1, 0)], b = P[Math.min(j + 1, P.length - 1)]; return (b[k] - a[k]) / (b[0] - a[0]); };
    const a = P[i], b = P[i + 1], h = b[0] - a[0], t = Math.min(1, (u - a[0]) / h), t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * a[k] + (t3 - 2 * t2 + t) * h * sl(i) + (3 * t2 - 2 * t3) * b[k] + (t3 - t2) * h * sl(i + 1);
  };
  const X = u => .5 - .9 * u, side = (u, y) => { const a = body(u, 1), b = body(u, 2), c = (2 * y - a - b) / (a - b); return body(u, 3) * Math.sqrt(Math.max(0, 1 - c * c)); };
  const canvas2 = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  const tex = (c, srgb = true) => { const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };

  // skin, painted as seen from the side; the grey copy gives the scales their relief
  const w = 1024, h = 683, S = w / .9, [skin, g] = canvas2(w, h), [relief, q] = canvas2(w, h), py = y => (.34 - y) * S;
  const mixc = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), css = (c, a = 1) => `rgba(${c.map(v => Math.max(0, Math.min(255, Math.round(v)))).join()},${a})`;
  const tone = (x, y) => { const u = Math.min(1, Math.max(0, x / w)), a = body(u, 1), b = body(u, 2), v = Math.min(1, Math.max(0, (a - (.34 - y / S)) / (a - b))); return v < .45 ? mixc([158, 12, 6], [226, 34, 10], v / .45) : mixc([226, 34, 10], [255, 128, 62], Math.pow((v - .45) / .55, 1.5)); };
  for (let x = 0; x < w; x += 8) for (let y = 0; y < h; y += 8) { g.fillStyle = css(tone(x + 4, y + 4)); g.fillRect(x, y, 8, 8); }
  q.fillStyle = '#808080'; q.fillRect(0, 0, w, h);
  const gill = y => 268 + 52 * Math.sqrt(Math.max(0, 1 - Math.pow((y - py(-.01)) / 200, 2)));
  for (let x = w + 12, c = 0; x > 215; x -= 21, c++) for (let y = -14 + (c % 2) * 15; y < h + 20; y += 30) { // tail first, so each scale lies over the one behind it
    if (x < gill(y) - 6 && y > py(.2)) continue;
    const r = 21, k = tone(x, y), j = rnd(-13, 13), f = g.createRadialGradient(x - 8, y, 2, x, y, r);
    f.addColorStop(0, css(mixc(k, [70, 0, 0], .2).map(v => v + j))); f.addColorStop(.62, css(k.map(v => v + j))); f.addColorStop(.88, css(mixc(k, [255, 176, 110], .3))); f.addColorStop(1, css(mixc(k, [60, 0, 0], .45)));
    g.fillStyle = f; g.beginPath(); g.ellipse(x, y, r, 18, 0, 0, 7); g.fill();
    const b = q.createLinearGradient(x - r, 0, x + r, 0); b.addColorStop(0, '#4a4a4a'); b.addColorStop(.85, '#c8c8c8'); b.addColorStop(1, '#8a8a8a');
    q.fillStyle = b; q.beginPath(); q.ellipse(x, y, r, 18, 0, 0, 7); q.fill();
  }
  for (let i = 0; i < 1500; i++) { const x = rnd(0, 300), y = rnd(0, h); if (x < gill(y)) { g.fillStyle = Math.random() < .5 ? 'rgba(255,170,100,.09)' : 'rgba(90,0,0,.09)'; g.beginPath(); g.arc(x, y, rnd(1, 5), 0, 7); g.fill(); } }
  const line = (c, f, cols) => { for (const [lw, s] of cols) { c.lineWidth = lw; c.strokeStyle = s; c.beginPath(); f(c); c.stroke(); } };
  const cover = c => { for (let y = py(.16); y < py(-.19); y += 6) c.lineTo(gill(y), y); };
  line(g, cover, [[22, 'rgba(90,0,0,.13)'], [12, 'rgba(80,0,0,.2)'], [4, 'rgba(60,0,0,.5)']]); line(q, cover, [[14, 'rgba(0,0,0,.35)'], [6, 'rgba(0,0,0,.6)']]);
  const cheek = c => c.arc(150, py(.02), 88, -.5, .75); line(g, cheek, [[12, 'rgba(90,0,0,.1)'], [4, 'rgba(90,0,0,.2)']]); line(q, cheek, [[8, 'rgba(0,0,0,.3)']]);
  const wet = { clearcoat: 1, clearcoatRoughness: .16 };

  const a = 40, n = 72, pos = [], uv = [], ix = [];
  for (let i = 0; i <= n; i++) for (let j = 0; j <= a; j++) {
    const u = Math.pow(i / n, 1.25), th = j / a * Math.PI * 2, t = body(u, 1), b = body(u, 2), y = (t + b) / 2 + Math.cos(th) * (t - b) / 2;
    pos.push(X(u), y, Math.sin(th) * body(u, 3)); uv.push(u, 1 - py(y) / h);
    if (i < n && j < a) { const k = i * (a + 1) + j; ix.push(k, k + a + 1, k + 1, k + 1, k + a + 1, k + a + 2); }
  }
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); geo.setIndex(ix); geo.computeVertexNormals();
  add(geo, new T.MeshPhysicalMaterial({ color: 0xcfc0c6, map: tex(skin), bumpMap: tex(relief, false), bumpScale: 1.6, roughness: .42, metalness: .05, side: T.DoubleSide, envMapIntensity: .7, ...wet }));

  // fins: thin skin between rays, clearer towards a frayed edge
  const [fc, x] = canvas2(512, 256);
  for (let i = 0; i < 512; i++) { const ray = Math.pow(.5 + .5 * Math.cos(i / 512 * Math.PI * 2 * 17), 3), l = x.createLinearGradient(0, 256, 0, 0), c = mixc([238, 62, 20], [150, 10, 4], ray); l.addColorStop(0, css(c, .97)); l.addColorStop(.5, css(c, .5 + .36 * ray)); l.addColorStop(.93 + .05 * ray, css(mixc(c, [255, 140, 80], .4), .3 + .4 * ray)); l.addColorStop(1, css(c, 0)); x.fillStyle = l; x.fillRect(i, 0, 1, 256); }
  const fin = new T.MeshPhysicalMaterial({ map: tex(fc), transparent: true, depthWrite: false, side: T.DoubleSide, roughness: .4, color: 0xd8c8cc, emissive: 0x240402, envMapIntensity: .6, ...wet });
  const web = (root, tip, wave = .012) => {
    const A = new T.CatmullRomCurve3(root.map(p => new T.Vector3(...p))), B = new T.CatmullRomCurve3(tip.map(p => new T.Vector3(...p))), I = 48, J = 10, ps = [], us = [], id = [];
    for (let i = 0; i <= I; i++) for (let j = 0; j <= J; j++) {
      const s = i / I, v = j / J, p = A.getPoint(s).lerp(B.getPoint(s), v); ps.push(p.x, p.y, p.z + wave * v * Math.sin(s * 34) + wave * 1.6 * v * v * Math.sin(s * 7)); us.push(s, v);
      if (i < I && j < J) { const k = i * (J + 1) + j; id.push(k, k + 1, k + J + 1, k + 1, k + J + 2, k + J + 1); }
    }
    const f = new T.BufferGeometry(); f.setAttribute('position', new T.Float32BufferAttribute(ps, 3)); f.setAttribute('uv', new T.Float32BufferAttribute(us, 2)); f.setIndex(id); f.computeVertexNormals(); add(f, fin);
  };
  const edge = (k, from, to, dy) => Array.from({ length: 7 }, (_, i) => { const u = from + (to - from) * i / 6; return [X(u), body(u, k) + dy, 0]; });
  web(edge(1, .29, .93, -.014), [[.23, .29, 0], [.13, .385, 0], [-.02, .43, 0], [-.18, .425, 0], [-.35, .39, 0], [-.56, .31, 0], [-.45, .13, 0]]);
  web(edge(2, .62, .93, .014), [[-.07, -.24, 0], [-.15, -.34, 0], [-.27, -.385, 0], [-.42, -.36, 0], [-.55, -.27, 0], [-.45, -.11, 0]]);
  web([[-.385, .095, 0], [-.395, .01, 0], [-.385, -.075, 0]], [[-.57, .19, 0], [-.68, .2, 0], [-.715, .1, 0], [-.72, .01, 0], [-.715, -.08, 0], [-.68, -.18, 0], [-.57, -.17, 0]], .016);
  for (const s of [-1, 1]) {
    web([[.16, -.215, s * .05], [.09, -.232, s * .05]], [[.13, -.34, s * .09], [.05, -.42, s * .11], [-.03, -.4, s * .1], [.0, -.28, s * .07]]);
    const z = side(.335, -.05); web([[.2, -.015, s * (z - .004)], [.195, -.085, s * (z - .006)]], [[.09, .045, s * (z + .05)], [.02, .0, s * (z + .085)], [.0, -.08, s * (z + .1)], [.05, -.16, s * (z + .08)], [.13, -.16, s * (z + .04)]], .006);
  }

  // eyes: black pupil in a gold ring under a clear, wet dome
  const [ec, e] = canvas2(256, 256), er = e.createRadialGradient(128, 128, 0, 128, 128, 128);
  [[0, '#020102'], [.5, '#040203'], [.55, '#ffe08a'], [.64, '#f0a020'], [.82, '#c2500c'], [.92, '#3a0804'], [1, '#2a0402']].forEach(s => er.addColorStop(...s)); e.fillStyle = er; e.fillRect(0, 0, 256, 256);
  const em = new T.MeshPhysicalMaterial({ map: tex(ec), roughness: .2, clearcoat: 1, clearcoatRoughness: .02 }), eg = new T.SphereGeometry(1, 28, 20);
  { const p = eg.attributes.position, u = eg.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, .5 + p.getX(i) * .5, .5 + p.getY(i) * .5); }
  for (const s of [-1, 1]) { const m = new T.Mesh(eg, em); m.scale.set(.043, .043, .026); m.position.set(X(.15), .072, s * (side(.15, .072) - .004)); m.rotation.y = s * .32; fish.add(m); }
  // the small beak that never quite closes
  const lip = new T.Mesh(new T.TorusGeometry(.021, .0105, 12, 24), new T.MeshPhysicalMaterial({ color: 0xe8401c, roughness: .4, ...wet })), gape = new T.Mesh(new T.CircleGeometry(.02, 20), new T.MeshStandardMaterial({ color: 0x1c0202, roughness: 1 }));
  lip.scale.set(.75, 1.15, 1.1); lip.rotation.y = gape.rotation.y = Math.PI / 2; lip.position.set(.5, -.022, 0); gape.position.set(.502, -.022, 0); gape.scale.set(.75, 1.15, 1); fish.add(lip, gape);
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
  const mr = tall ? .042 : .055, mx = tall ? e * .56 : e * .6; moonY = tall ? .4 : .29;
  U.moon.value.set(mx, moonY, mr);
  const cz = tall ? Math.min(.105, asp * .2) : Math.min(.165, asp * .11), cx = tall ? -e + cz * 1.25 : e * .06, cy = tall ? .2 : .2; U.cloud.value.set(cx, cy, cz);
  const KC = U.clouds.value;
  if (tall) { KC[0].set(e * .25, .08, cz * .62, .004); KC[1].set(-e * .15, .34, cz * .46, .003); KC[2].set(e * .7, .27, cz * .38, .0025); }
  else { KC[0].set(-e * .5, .31, cz * .6, .005); KC[1].set(e * .3, .04, cz * .5, .004); KC[2].set(-e * .78, .12, cz * .42, .003); }
  U.star.value.set(tall ? -e + .1 : -e * .72, tall ? .425 : .385);
  const M = cam.projectionMatrix.elements; M.fill(0); const n = .1, f = 100;
  M[0] = 2 * F / asp; M[5] = 2 * F; M[9] = -2 * h; M[10] = -(f + n) / (f - n); M[11] = -1; M[14] = -2 * f * n / (f - n);
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  const fx = tall ? e * .5 : e * .58; jump = { x: fx * 4.4 / F, z: -4.4 };
  key.position.set(mx * 6, 4.5, -3.2);
  place('moon', mx, moonY, mr * 3, mr * 3); place('cloud', cx, cy, cz * 2.3, cz * 1.25);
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
    leap += dt / 1.75; const s = Math.min(leap, 1), up = 4 * (tall ? 1.3 : 1.45), k = tall ? .54 : 1.05, span = tall ? 1.5 : 2.1;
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
