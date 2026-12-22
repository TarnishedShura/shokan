/* SHŌKAN · The city behind everything, as a small cartoon 3D world: WebGL2, no libraries, ink edges and flat colours.
   City3D(canvas) returns the same handle bg.js used to make ({ snow, refresh, wake, hold }), or null when it can't run.
   TOON is the building kit (boxes, blobs, signs, one shader); other places can build their own scenes with it. */
'use strict';
const TOON = (() => {
  const VS = `#version 300 es
  precision highp float; layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aU; layout(location=3) in vec4 aC; layout(location=4) in float aK;
  uniform mat4 uVP; uniform vec4 uAt; uniform float uFlip,uTime; out vec3 vW,vN,vC; out vec4 vU; flat out float vK,vS;
  void main(){ vec3 p=aP; if(aK>4.5&&aK<5.5) p.x+=sin(uTime*.9+aC.a*40.+p.y*.5)*.05*max(p.y-1.5,0.)*.4; p+=uAt.xyz; vW=p; vN=aN; vU=aU; vC=aC.rgb; vS=aC.a; vK=aK; if(uFlip>.5) p.y=-p.y; gl_Position=uVP*vec4(p,1.); }`;
  // kinds: 0 building front, 1 painted, 2 glowing, 3 ground, 4 shop front, 5 leaves, 6 train
  const FS = `#version 300 es
  precision highp float; in vec3 vW,vN,vC; in vec4 vU; flat in float vK,vS; out vec4 o;
  uniform vec3 uEye,uFog,uKey,uRim; uniform float uTime,uSnow,uFlip,uFar,uDim;
  float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
  float box(vec2 p,vec2 a,vec2 b,vec2 w){ vec2 q=smoothstep(a-w,a+w,p)*smoothstep(b+w,b-w,p); return q.x*q.y; }
  void main(){
    vec3 n=normalize(vN), c=vC; float glow=0.; vec2 u=vU.xy, sz=vU.zw, fw=fwidth(u)+1e-5; float far=smoothstep(.30,.75,max(fw.x,fw.y));
    // three flat tones, like a painted cel: moonlit tops, a pink side and a blue side
    float top=step(.6,n.y), sd=dot(n,vec3(.55,.1,.83)); vec3 lit=c*(top>.5?1.75:sd>.35?1.12:sd>-.2?.78:.55); lit+=c*uKey*max(n.x,0.)*.55+c*uRim*max(-n.x,0.)*.55;
    if(vK<.5&&top<.5){ // windows
      float st=floor(vS*3.99); vec2 cs=st<1.?vec2(1.9,2.7):st<2.?vec2(3.1,2.7):st<3.?vec2(1.35,2.7):vec2(2.3,3.0); vec2 g=u/cs, id=floor(g), f=fract(g); vec2 w=fw/cs;
      vec2 a=st<1.?vec2(.20,.24):st<2.?vec2(.07,.34):st<3.?vec2(.18,.14):vec2(.14,.20), b=st<1.?vec2(.80,.80):st<2.?vec2(.93,.82):st<3.?vec2(.82,.88):vec2(.86,.84); float inside=step(sz.x-mod(sz.x,cs.x),0.)+step(id.x+.5,floor(sz.x/cs.x))*step(1.,id.y)*step(id.y+.9,floor(sz.y/cs.y));
      float r=h1(id+vS*91.), r2=h1(id*1.7+vS*37.+3.); float on=step(r,.34)*step(.06,fract(r2*7.+uTime*.006*(r2-.3))); float win=box(f,a,b,w)*min(inside,1.)*(1.-far);
      vec3 wc=r2<.62?vec3(1.,.74,.36):r2<.80?vec3(1.,.55,.62):vec3(.50,.88,1.); wc*=.72+.28*step(.5,fract(f.y*2.+r)); float mul=1.-.75*box(f,vec2(.485,0.),vec2(.515,1.),w)*step(.5,r2)-.6*step(.55,f.y)*step(r2,.35)*.6;
      vec3 dark=c*.42+vec3(.02,.03,.07); lit=mix(lit,mix(dark,wc*mul,on),win); glow=win*on; lit=mix(lit,lit+vec3(.10,.07,.06),far*.9);
      float sill=box(f,vec2(a.x-.04,a.y-.07),vec2(b.x+.04,a.y-.01),w)*min(inside,1.)*(1.-far); lit=mix(lit,c*1.7+.02,sill); if(st>2.5) lit*=1.-.22*step(.93,f.y);
    } else if(vK>3.5&&vK<4.5){ float bay=3.6, k=floor(u.x/bay), f=fract(u.x/bay), r=h1(vec2(k,vS*50.)); vec3 wc=r<.4?vec3(1.,.72,.35):r<.7?vec3(1.,.42,.60):vec3(.42,.86,1.); vec2 w=fw/vec2(bay,1.); float g=box(vec2(f,u.y),vec2(.07,.35),vec2(.93,2.6),vec2(w.x,fw.y)); vec3 in1=wc*(.50+.45*smoothstep(0.,2.6,u.y)); float det=1.-far; vec2 q=vec2(f*bay,u.y);
      float shelf=step(.5,r)*(step(.62,f)*step(abs(fract(q.y/.62)-.5),.06)+step(.62,f)*step(.12,fract(q.y/.62))*step(fract(q.y/.62),.30+.45*h1(floor(vec2(q.x/.24,q.y/.62))+k))*step(.18,fract(q.x/.24))); in1=mix(in1,wc*.30+vec3(.10,.03,.10)*h1(floor(q/.24)),clamp(shelf,0.,1.)*det);
      float px=1.15+.5*r; float man=max(step(length((q-vec2(px,1.62))*vec2(1.,.92)),.19),step(abs(q.x-px),.27-.05*step(1.25,q.y))*step(q.y,1.42)); in1=mix(in1,wc*.16,man*step(h1(vec2(k,vS*9.)),.55)*det);
      float nor=step(2.02,u.y)*step(.04,abs(fract(q.x/.62)-.5)-.0)*step(abs(fract(q.x/.62)-.5),.46); vec3 nc=r<.4?vec3(.80,.14,.26):r<.7?vec3(.20,.16,.46):vec3(.86,.78,.68); in1=mix(in1,nc*(.8+.2*step(.5,fract(q.x/1.24))),nor*det);
      in1*=1.-.6*box(vec2(f,u.y),vec2(.49,.3),vec2(.51,2.02),vec2(w.x,fw.y)); lit=mix(lit,in1,g); glow=g*(1.-nor*.8*det); }
    else if(vK>1.5&&vK<2.5){ lit=c*(.86+.14*sin(uTime*3.+vS*50.)); glow=1.; }
    else if(vK>4.5&&vK<5.5){ float t=dot(n,normalize(vec3(.35,.85,.4))); lit=c*(t>.45?1.35:t>-.05?.92:.58); if(uSnow>.5) lit=mix(lit,vec3(.80,.86,1.),smoothstep(.30,.36,n.y+.12*ns(vW.xz*3.))); }
    else if(vK>5.5){ float f=fract(u.x/2.2); float g=box(vec2(f,u.y),vec2(.12,1.25),vec2(.88,2.3),vec2(fw.x/2.2,fw.y)); lit=mix(lit,vec3(1.,.86,.55),g); lit=mix(lit,vec3(1.,.20,.52),box(u,vec2(-1.,.75),vec2(999.,.95),fw)); glow=g; }
    if(uSnow>.5&&top>.5&&vK<4.5&&vW.y>.4&&(vK<1.5||vK>3.5)) lit=vec3(.60,.66,.92)*(.92+.12*ns(vW.xz*.8));
    // ink along every edge
    if(sz.x>0.&&vK!=2.){ vec2 e=min(u,sz-u)/fw; float ed=1.-smoothstep(.6,1.7,min(e.x,e.y)); lit=mix(lit,vec3(.018,.010,.045),ed*.85*(1.-far*.6)*(1.-glow*.4)); }
    // neon from the shops washes up the walls
    if(vK<3.5&&vK!=2.){ float q=exp(-max(vW.y,0.)*.17); lit+=q*(.5+.5*c*3.)*mix(vec3(.62,.10,.36),vec3(.08,.34,.52),smoothstep(.3,.7,ns(vec2(vW.z*.055+7.,sign(vW.x)*3.))))*.42; }
    float d=length(vW-uEye), fg=1.-exp(-pow(d/uFar,1.35)); fg*=mix(1.,.72,smoothstep(0.,60.,vW.y)); lit=mix(lit,uFog,fg*(1.-glow*.45)); lit*=uDim; if(uFlip>.5) lit*=.72; o=vec4(lit,1.); }`;
  const prog = (gl, v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error('city shader: ' + gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('city link: ' + gl.getProgramInfoLog(p)); const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = gl.getUniformLocation(p, a.name); } return { p, u }; };
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const rng = (s) => () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  // ----- a builder: everything lands in one buffer, so a whole city is one draw call -----
  function build() {
    const v = []; const put = (p, n, u, c, s, k) => v.push(p[0], p[1], p[2], n[0], n[1], n[2], u[0], u[1], u[2], u[3], c[0], c[1], c[2], s, k);
    const quad = (a, b, c, d, n, w, h, col, seed, kind) => { put(a, n, [0, 0, w, h], col, seed, kind); put(b, n, [w, 0, w, h], col, seed, kind); put(c, n, [w, h, w, h], col, seed, kind); put(a, n, [0, 0, w, h], col, seed, kind); put(c, n, [w, h, w, h], col, seed, kind); put(d, n, [0, h, w, h], col, seed, kind); };
    const box = (x, y, z, w, h, d, col, kind = 1, seed = 0, skip = '') => { const c = typeof col === 'string' ? hex(col) : col, X = w / 2, Z = d / 2, A = x - X, B = x + X, E = z - Z, F = z + Z, G = y + h;
      if (!skip.includes('f')) quad([A, y, F], [B, y, F], [B, G, F], [A, G, F], [0, 0, 1], w, h, c, seed, kind); if (!skip.includes('r')) quad([B, y, F], [B, y, E], [B, G, E], [B, G, F], [1, 0, 0], d, h, c, seed, kind); if (!skip.includes('l')) quad([A, y, E], [A, y, F], [A, G, F], [A, G, E], [-1, 0, 0], d, h, c, seed, kind); if (!skip.includes('b')) quad([B, y, E], [A, y, E], [A, G, E], [B, G, E], [0, 0, -1], w, h, c, seed, kind); if (!skip.includes('t')) quad([A, G, F], [B, G, F], [B, G, E], [A, G, E], [0, 1, 0], w, d, c, seed, kind === 4 ? 1 : kind); };
    const ico = (() => { const t = (1 + Math.sqrt(5)) / 2, P = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map((q) => { const l = Math.hypot(...q); return q.map((x) => x / l); }), F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]], mid = (a, b) => { const q = a.map((x, i) => x + b[i]), l = Math.hypot(...q); return q.map((x) => x / l); }, o = []; for (const f of F) { const [a, b, c] = f.map((i) => P[i]), d = mid(a, b), e = mid(b, c), g = mid(c, a); o.push([a, d, g], [d, b, e], [g, e, c], [d, e, g]); } return o; })();
    const blob = (x, y, z, rx, ry, rz, col, seed = 0, kind = 5, r = null) => { const c = typeof col === 'string' ? hex(col) : col; for (const t of ico) for (const q of t) { const j = r ? 1 + 0.10 * Math.sin(q[0] * 5 + seed * 40) * Math.cos(q[1] * 4 + seed * 20) : 1; put([x + q[0] * rx * j, y + q[1] * ry * j, z + q[2] * rz * j], q, [0, 0, -1, -1], c, seed, kind); } };
    const beam = (a, b, t, col, kind = 1) => { const c = typeof col === 'string' ? hex(col) : col, d = b.map((q, i) => q - a[i]), l = Math.hypot(...d), u = Math.abs(d[1]) / l > 0.9 ? [1, 0, 0] : [0, 1, 0], s = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]], m = Math.hypot(...s), S = s.map((q) => (q / m) * t), U = [(S[1] * d[2] - S[2] * d[1]) / l, (S[2] * d[0] - S[0] * d[2]) / l, (S[0] * d[1] - S[1] * d[0]) / l], K = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([p, q]) => S.map((x, i) => x * p + U[i] * q)); for (let i = 0; i < 4; i++) { const p = K[i], q = K[(i + 1) % 4], n = p.map((x, j) => (x + q[j]) / (2 * t)), pt = (o, k) => o.map((x, j) => x + k[j]); quad(pt(a, p), pt(b, p), pt(b, q), pt(a, q), n, -1, -1, c, 0, kind); } };
    return { v, quad, box, blob, beam, put, get n() { return v.length / 15; } };
  }
  const mesh = (gl, v) => { const a = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); [[0, 3, 0], [1, 3, 12], [2, 4, 24], [3, 4, 40], [4, 1, 56]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 60, o); }); gl.bindVertexArray(null); return { a, b, n: v.length / 15 }; };
  const persp = (fov, asp, n, f) => { const t = 1 / Math.tan(fov / 2); return [t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, (2 * f * n) / (n - f), 0]; };
  const look = (e, a) => { const z = e.map((x, i) => x - a[i]), l = Math.hypot(...z); z.forEach((_, i) => (z[i] /= l)); const x = [z[2], 0, -z[0]], m = Math.hypot(...x); x.forEach((_, i) => (x[i] /= m)); const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]], d = (q) => -(q[0] * e[0] + q[1] * e[1] + q[2] * e[2]); return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, d(x), d(y), d(z), 1]; };
  const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
  return { VS, FS, prog, hex, rng, build, mesh, persp, look, mul };
})();

window.City3D = function (cv) {
  const gl = cv.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'low-power' }); if (!gl) return null;
  const LITE = matchMedia('(pointer: coarse)').matches, reduce = () => document.documentElement.classList.contains('rm') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SIGNS = ['ラーメン', 'カラオケ', '居酒屋', 'ホテル', '書店', '喫茶', '薬局', '焼肉', 'ゲーム', '寿司', '召喚', '古着屋'], NEON = ['#ff2e88', '#22e4ff', '#ffe14d', '#b66bff', '#3ee08f', '#ff6b3d'];
  const SKYF = `#version 300 es
  precision highp float; in vec2 u; out vec4 o; uniform vec2 uRes,uOff; uniform float uTime,uHor,uDim; uniform vec3 uFog;
  float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
  void main(){ float a=uRes.x/uRes.y; vec2 p=vec2((u.x-.5)*a,u.y-uHor)+uOff; float y=p.y; vec3 c=mix(uFog,vec3(.105,.050,.215),smoothstep(-.02,.24,y)); c=mix(c,vec3(.035,.025,.105),smoothstep(.18,.72,y));
    vec2 m=p-vec2(min(a*.27,.34),.36); float r=length(m), R=.075; float px=1.5/uRes.y; vec3 mc=mix(vec3(1.,.93,.80),vec3(.95,.78,.72),smoothstep(-.02,.0,-(length(m-vec2(-.028,.018))-R))*0.+step(R*.97,length(m-vec2(-.03,.02)))*.55); mc=mix(mc,vec3(.90,.76,.72),step(length(m-vec2(-.02,-.01)),.014)+step(length(m-vec2(.022,.026)),.010)+step(length(m-vec2(.012,-.032)),.008)); c+=vec3(.55,.24,.42)*exp(-max(r-R,0.)*9.)*.42; c=mix(c,mc*.93,smoothstep(px,-px,r-R));
    vec2 q=p*46.; vec2 i=floor(q); float h=h1(i); if(h>.93&&y>.10&&r>R*1.2){ vec2 w=abs(fract(q)-.3-.4*vec2(h1(i+2.),h1(i+5.))); float s=.10+.10*h1(i+8.); c+=vec3(.9,.88,1.)*smoothstep(s,.0,w.x+w.y+4.*w.x*w.y/s)*(.45+.4*sin(uTime*(.6+h)+h*70.)); }
    for(int k=0;k<2;k++){ float fk=float(k); vec2 b=vec2(p.x*(1.6+fk)+uTime*(.004+.004*fk)+fk*9.,p.y*5.5); float d=ns(b*1.5+3.)*.65+ns(b*4.)*.25+ns(b*9.)*.10-abs(p.y-(.20+.13*fk))*3.2; float e=smoothstep(.36,.375,d); c=mix(c,mix(vec3(.24,.10,.33),vec3(.15,.075,.27),fk),e*.85); c=mix(c,vec3(.44,.18,.44),smoothstep(.36,.37,d)*smoothstep(.41,.40,d)*.7); }
    o=vec4(c*uDim,1.); }`;
  const QV = `#version 300 es
  out vec2 u; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); u=p; gl_Position=vec4(p*2.-1.,.9999,1.); }`;
  const ROADF = `#version 300 es
  precision highp float; in vec3 vW,vN,vC; in vec4 vU; flat in float vK,vS; out vec4 o; uniform vec3 uEye,uFog; uniform float uTime,uSnow,uFar,uDim;
  float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
  float bar(float x,float a,float b,float w){ return smoothstep(a-w,a+w,x)*smoothstep(b+w,b-w,x); }
  void main(){ vec2 p=vW.xz, f=fwidth(p)+1e-4; float far=smoothstep(.4,1.6,max(f.x,f.y)); vec3 c=vec3(.082,.058,.150); float ax=abs(p.x);
    float dash=bar(p.x,-.09,.09,f.x)*step(.45,fract(p.y/7.)); float edge=bar(ax,5.75,5.92,f.x); float cw=step(4.,mod(p.y+36.,84.))*step(mod(p.y+36.,84.),9.)*bar(fract(p.x/1.3),.18,.72,f.x/1.3)*step(ax,5.4); float paint=max(max(dash,edge),cw)*(1.-far*.6); float pud=smoothstep(.44,.60,ns(p*vec2(.35,.16)+4.)*.7+ns(p*1.1)*.3); float a=mix(.88,.64,pud);
    c=mix(c,vec3(.62,.58,.74),paint*.75); a=mix(a,.93,paint); if(uSnow>.5){ float s=smoothstep(.50,.56,ns(p*vec2(.9,.28))*.6+ns(p*2.3)*.25+smoothstep(2.6,5.8,ax)*.34-.02); float s2=smoothstep(.40,.50,ns(p*vec2(.9,.28))*.6+ns(p*2.3)*.25+smoothstep(2.6,5.8,ax)*.34-.02); c=mix(c,vec3(.17,.15,.31),s2); c=mix(c,vec3(.33,.34,.58),s); a=mix(a,.95,s2); }
    float d=length(vW-uEye), fg=1.-exp(-pow(d/uFar,1.35)); c=mix(c,uFog,fg); o=vec4(c*uDim,mix(a,1.,fg)); }`;
  const SIGNV = `#version 300 es
  layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aU; layout(location=3) in vec4 aC; uniform mat4 uVP; uniform float uFlip,uTime; out vec2 vT; out float vF; out vec3 vW; void main(){ vec3 p=aP; vW=p; vT=aU.xy; float k=fract(uTime*.13+aC.a*7.); vF=aC.a>.72&&k>.93?.25+.6*step(.5,fract(uTime*11.+aC.a*3.)):1.; if(uFlip>.5) p.y=-p.y; gl_Position=uVP*vec4(p,1.); }`;
  const SIGNF = `#version 300 es
  precision highp float; in vec2 vT; in float vF; in vec3 vW; out vec4 o; uniform sampler2D tS; uniform vec3 uEye; uniform float uFar,uFlip,uDim; void main(){ vec4 c=texture(tS,vT); float d=length(vW-uEye); c*=mix(1.,.35,1.-exp(-pow(d/uFar,1.35))); c.rgb*=vF; o=c*(uFlip>.5?.6:1.)*uDim; }`;
  const SNOWV = `#version 300 es
  precision highp float; uniform mat4 uVP; uniform float uTime,uPx,uRain; uniform vec3 uEye; out float vA; float h(float n){ return fract(sin(n*127.1)*43758.5453); }
  void main(){ float i=float(gl_VertexID); vec3 b=vec3(44.,30.,60.); vec3 p=vec3(h(i),h(i+.3),h(i+.7))*b; p.y-=uTime*(uRain>.5?26.:1.5+h(i+.9)*1.3); p.x+=uRain>.5?p.y*.1:sin(uTime*.7+i)*.8; p=mod(p-vec3(0.,0.,0.),b); p+=vec3(-22.,uEye.y-13.,uEye.z-61.); if(uRain>.5) p.y+=(float(gl_VertexID%2))*.7; gl_Position=uVP*vec4(p,1.); gl_PointSize=clamp(uPx*(.07+.09*h(i+.5))/gl_Position.w,1.5,uPx*.02); vA=.85*smoothstep(1.5,6.,gl_Position.w); }`;
  const SNOWF = `#version 300 es
  precision highp float; in float vA; out vec4 o; uniform float uRain,uDim; void main(){ if(uRain>.5){ o=vec4(vec3(.62,.72,1.)*.18,0.); return; } float d=length(gl_PointCoord-.5)*2.; float a=smoothstep(1.,.75,d)*vA; o=vec4(vec3(.86,.90,1.)*a*uDim,a); }`;
  let P, M, W = 0, H = 0, snow = false, on = true, held = false, raf = 0, last = 0, lost = false, ready = false, mx = 0, my = 0, smx = 0, smy = 0, scr = 0, scale = 1, slow = 0, train = { x: 999, t: 5 }, cars = [], T0 = performance.now(), sign = null, frames = 0, lamp = 0.7;

  function atlas() { // twelve standing signs with their glow already around them
    const c = document.createElement('canvas'), S = 1024; c.width = c.height = S; const x = c.getContext('2d'), cw = S / 6, ch = S / 2; SIGNS.forEach((t, i) => { const col = NEON[i % 6], chars = [...t], fs = Math.min(96, (ch - 110) / chars.length - 6), cx = (i % 6) * cw + cw / 2, cy = Math.floor(i / 6) * ch + ch / 2, w = fs + 26, h = chars.length * (fs + 4) + 30; x.save(); x.beginPath(); x.rect((i % 6) * cw, Math.floor(i / 6) * ch, cw, ch); x.clip(); x.translate(cx, cy); x.shadowColor = col; x.shadowBlur = 34; x.fillStyle = '#150a26'; x.beginPath(); x.roundRect ? x.roundRect(-w / 2, -h / 2, w, h, 12) : x.rect(-w / 2, -h / 2, w, h); x.fill(); x.fill(); x.shadowBlur = 12; x.lineWidth = 6; x.strokeStyle = col; x.stroke(); x.font = `400 ${fs}px "Dela Gothic One", "Zen Kaku Gothic New", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.shadowBlur = 18; chars.forEach((k, j) => { x.save(); x.translate(0, -h / 2 + 17 + (fs + 4) * (j + 0.5)); if (k === 'ー') x.rotate(Math.PI / 2); x.fillText(k, 0, 2); x.restore(); }); x.restore(); }); return c; }
  function world() {
    const r = TOON.rng(20261225), b = TOON.build(), s = [], sg = TOON.build(), TONES = ['#2c2358', '#3b2160', '#1f2c5e', '#4a2154', '#26356b', '#33305f', '#542648', '#1d3a5c'], pick = (a) => a[Math.floor(r() * a.length)];
    const standing = (x, y, z, h, i, flat) => { const w = h / 3 * 1, u0 = (i % 6) / 6, v0 = Math.floor(i / 6) / 2, seed = r(), n = [0, 0, 1], V = (p, a, c) => sg.put(p, n, [u0 + a / 6, v0 + c / 2, 0, 0], [1, 1, 1], seed, 0); const A = flat ? [x, y, z - w / 2] : [x - w / 2, y, z], B = flat ? [x, y, z + w / 2] : [x + w / 2, y, z], up = (q) => [q[0], q[1] + h, q[2]]; if (flat && x < 0) { const t = A.slice(); A[2] = B[2]; B[2] = t[2]; } V(A, 0, 1); V(B, 1, 1); V(up(B), 1, 0); V(A, 0, 1); V(up(B), 1, 0); V(up(A), 0, 0); };
    for (const sd of [-1, 1]) { let z = 22; while (z > -230) {
      const d = 9 + r() * 10, h = 12 + r() * r() * 46 + (z < -120 ? 14 : 0), w = 16, x = sd * (10.2 + w / 2), c = pick(TONES), seed = r(), zc = z - d / 2; b.box(x, 3.4, zc, w, h, d - 0.5, c, 0, seed, 'b'); b.box(x, 0, zc, w + 0.5, 3.4, d - 0.3, '#3a2a62', 4, r(), 'b');
      const aw = pick(['#c22a68', '#1f8fae', '#c58a22', '#7a48c8', '#2a9a6c']), n = Math.max(1, Math.floor(d / 4)); for (let i = 0; i < n; i++) if (r() < 0.75) { const az = z - (i + 0.5) * (d / n); b.box(x - sd * (w / 2 + 0.85), 3.05, az, 1.5, 0.32, d / n - 0.8, aw, 1); }
      const top = 3.4 + h; b.box(x, top, zc, w + 0.5, 0.7, d, c, 1); if (r() < 0.5) b.box(x - sd * (w * 0.15), top + 0.7, zc, w * 0.4, 3 + r() * 4, d * 0.5, c, 0, r()); const q = r(), tx = x - sd * w * 0.32;
      if (q < 0.35) { for (const k of [-0.8, 0.8]) b.box(tx + k, top + 0.7, zc, 0.2, 1.6, 0.2, '#2a2148'); b.box(tx, top + 2.3, zc, 2.8, 2.4, 2.8, '#7a4a5e'); b.box(tx, top + 4.7, zc, 3.1, 0.4, 3.1, '#4f3050'); } else if (q < 0.6) { b.box(tx, top + 0.7, zc, 0.18, 7, 0.18, '#3a3160'); b.box(tx, top + 7.7, zc, 0.42, 0.42, 0.42, '#ff3a50', 2, r()); } else for (let i = 0; i < 2; i++) b.box(tx, top + 0.7, zc - 1.4 + i * 2.8, 1.8, 1.1, 1.6, '#5d5a86');
      if (h > 13 && r() < 0.85) { const hs = 7 + r() * 5; standing(sd * 8.9, 5 + r() * Math.max(1, h - hs - 4) * 0.6, z - 0.6 - r() * (d - 2), hs, Math.floor(r() * 12)); } if (h > 16 && r() < 0.4) standing(sd * 10.12, 6 + r() * 6, zc, 9 + r() * 4, Math.floor(r() * 12), true);
      if (r() < 0.45) b.box(sd * 9.55, 0.16, zc + 1, 0.9, 2.1, 1.1, pick(['#d23a5a', '#3a8fd2']), 1), b.box(sd * 9.08, 0.75, zc + 1, 0.06, 1.2, 0.85, '#d9f4ff', 2, 0.1);
      z -= d + (r() < 0.12 ? 3 : 0); } }
    for (const sd of [-1, 1]) { b.box(sd * 8.1, 0, -104, 4.3, 0.16, 260, '#463c72', 1); for (let z = 6; z > -200; z -= 17) { b.box(sd * 6.5, 0.16, z, 0.22, 6.4, 0.22, '#231b45'); b.beam([sd * 6.5, 6.5, z], [sd * 4.6, 7.1, z], 0.09, '#231b45'); b.box(sd * 4.6, 6.85, z, 0.9, 0.22, 0.42, '#ffdf9a', 2, 0.2); const tz = z - 8.5, pk = r() < 0.6; b.beam([sd * 6.9, 0, tz], [sd * 6.8, 2.7, tz], 0.13, '#4a2c4a'); const lc = pk ? '#e0689c' : '#3f8f86'; b.blob(sd * 6.8, 3.6, tz, 1.45, 1.2, 1.45, lc, r(), 5, 1); b.blob(sd * 6.3, 4.4, tz + 0.5, 1.0, 0.85, 1.0, lc, r(), 5, 1); b.blob(sd * 7.4, 4.3, tz - 0.4, 0.95, 0.8, 0.95, lc, r(), 5, 1); } }
    // wires and lantern strings across the road, and the railway bridge
    for (let i = 0; i < 9; i++) { const z = -8 - i * 21, y = 9.5 + r() * 3, L = i % 2 === 0; let a = [-10, y, z]; for (let k = 1; k <= 12; k++) { const t = k / 12, p = [-10 + 20 * t, y - Math.sin(Math.PI * t) * 1.7, z]; b.beam(a, p, 0.035, '#1a1236'); if (L && k < 12) b.blob(p[0], p[1] - 0.45, z, 0.32, 0.38, 0.32, snow ? ['#ff4d5e', '#ffe08a', '#3ee08f'][k % 3] : '#ff5a52', k / 12, 2); a = p; } }
    const tz = -74; b.box(0, 12.2, tz, 90, 1.5, 5, '#3d3370', 1); b.box(0, 13.7, tz + 2.4, 90, 0.8, 0.2, '#5a4c98', 1); for (const x of [-7, 7]) b.box(x, 0, tz, 1.4, 12.2, 2.6, '#332a60', 1);
    // far towers closing the view
    for (let i = 0; i < 26; i++) { const x = (r() - 0.5) * 190, h = 34 + r() * 60; b.box(x, 0, -236 - r() * 40, 13 + r() * 12, h, 12, pick(TONES), 0, r(), 'bt'); }
    const road = TOON.build(); road.quad([-60, 0, 40], [60, 0, 40], [60, 0, -300], [-60, 0, -300], [0, 1, 0], -1, -1, [0, 0, 0], 0, 3);
    const car = TOON.build(); car.box(0, 0.35, 0, 1.9, 0.75, 4.2, '#c2356e', 1); car.box(0, 1.1, -0.2, 1.65, 0.65, 2.2, '#241c48', 1); for (const x of [-0.65, 0.65]) { car.box(x, 0.6, 2.12, 0.42, 0.22, 0.06, '#fff2c8', 2, 0.1); car.box(x, 0.6, -2.12, 0.42, 0.22, 0.06, '#ff2a44', 2, 0.1); }
    const carB = TOON.build(); carB.box(0, 0.35, 0, 1.9, 0.75, 4.2, '#2c7fb8', 1); carB.box(0, 1.1, 0.2, 1.65, 0.65, 2.2, '#241c48', 1); for (const x of [-0.65, 0.65]) { carB.box(x, 0.6, -2.12, 0.42, 0.22, 0.06, '#fff2c8', 2, 0.1); carB.box(x, 0.6, 2.12, 0.42, 0.22, 0.06, '#ff2a44', 2, 0.1); }
    const tr = TOON.build(); for (let i = 0; i < 6; i++) { tr.box(i * 13.4, 14, tz, 13, 3.1, 2.8, '#d9d3ee', 6, 0.3); tr.box(i * 13.4, 17.1, tz, 12.6, 0.35, 2.5, '#8a80b8', 1); }
    if (M) for (const k of Object.values(M)) { gl.deleteBuffer(k.b); gl.deleteVertexArray(k.a); } M = { city: TOON.mesh(gl, b.v), sign: TOON.mesh(gl, sg.v), road: TOON.mesh(gl, road.v), carA: TOON.mesh(gl, car.v), carB: TOON.mesh(gl, carB.v), train: TOON.mesh(gl, tr.v) };
    cars = [{ k: 'carA', x: -2.6, z: -30, v: 9 }, { k: 'carA', x: -2.6, z: -150, v: 9 }, { k: 'carB', x: 2.6, z: -60, v: -11 }, { k: 'carB', x: 2.6, z: -170, v: -11 }];
  }
  function setup() {
    P = { toon: TOON.prog(gl, TOON.VS, TOON.FS), sky: TOON.prog(gl, QV, SKYF), road: TOON.prog(gl, TOON.VS, ROADF), sign: TOON.prog(gl, SIGNV, SIGNF), snow: TOON.prog(gl, SNOWV, SNOWF) }; P.none = gl.createVertexArray(); M = null; world();
    sign = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, sign); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas()); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); W = 0; ready = true;
  }
  function size() { const d = Math.min(LITE ? 1.25 : 1.5, devicePixelRatio || 1) * scale, w = Math.round(innerWidth * d), h = Math.round(innerHeight * d); if (w === W && h === H) return; W = cv.width = w; H = cv.height = h; }
  function draw(now, dt) {
    size(); { const to = /^#?\/?$/.test(location.hash) ? 0.70 : 0.36; lamp += (to - lamp) * (1 - Math.exp(-dt / 350)); } // the city turns its lights down behind pages full of text
    const t = (now - T0) / 1000, k = 1 - Math.exp(-dt / 420), still = reduce(); smx += (mx - smx) * k; smy += (my - smy) * k; scr += (Math.min(1, scrollY / 2600) - scr) * (1 - Math.exp(-dt / 260));
    const asp = W / H, eye = [smx * 3.2 + (still ? 0 : Math.sin(t * 0.13) * 0.9), 5.2 + scr * 30 - smy * 1.4, 15 - scr * 10], at = [smx * 1.2, 10.5 + scr * 12 + (asp < 1 ? 3 : 0), -45], fov = asp < 1 ? 1.12 : 0.92, VP = TOON.mul(TOON.persp(fov, asp, 0.5, 420), TOON.look(eye, at)), fog = [0.30, 0.105, 0.33], dim = lamp, FAR = 125;
    const hz = VP[4] * 0; void hz; const hv = [0, eye[1], -1e4], cy = (VP[1] * hv[0] + VP[5] * hv[1] + VP[9] * hv[2] + VP[13]) / (VP[3] * hv[0] + VP[7] * hv[1] + VP[11] * hv[2] + VP[15]);
    gl.viewport(0, 0, W, H); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
    gl.depthMask(false); gl.useProgram(P.sky.p); gl.bindVertexArray(P.none); gl.uniform2f(P.sky.u.uRes, W, H); gl.uniform2f(P.sky.u.uOff, -smx * 0.02, 0); gl.uniform1f(P.sky.u.uTime, t); gl.uniform1f(P.sky.u.uHor, cy * 0.5 + 0.5); gl.uniform1f(P.sky.u.uDim, dim); gl.uniform3fv(P.sky.u.uFog, fog); gl.depthFunc(gl.LEQUAL); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true);
    if (!still) { for (const c of cars) { c.z += (c.v * dt) / 1000; if (c.z > 30) c.z = -235; if (c.z < -235) c.z = 30; } if (train.x < 130) train.x += dt * 0.026; else { train.t -= dt / 1000; if (train.t < 0) { train.x = -150; train.t = 16 + Math.random() * 14; } } }
    const common = (q) => { gl.uniformMatrix4fv(q.uVP, false, VP); gl.uniform3fv(q.uEye, eye); if (q.uFog) gl.uniform3fv(q.uFog, fog); gl.uniform1f(q.uTime, still ? 1 : t); gl.uniform1f(q.uSnow, snow ? 1 : 0); gl.uniform1f(q.uFar, FAR); gl.uniform1f(q.uDim, dim); };
    const pass = (flip) => { const q = P.toon.u; gl.useProgram(P.toon.p); common(q); gl.uniform3f(q.uKey, 0.9, 0.18, 0.55); gl.uniform3f(q.uRim, 0.10, 0.55, 0.95); gl.uniform1f(q.uFlip, flip); const put = (m, x, y, z) => { gl.uniform4f(q.uAt, x, y, z, 0); gl.bindVertexArray(m.a); gl.drawArrays(gl.TRIANGLES, 0, m.n); }; put(M.city, 0, 0, 0); for (const c of cars) put(M[c.k], c.x, 0, c.z); if (train.x < 130) put(M.train, train.x, 0, 0);
      const s = P.sign.u; gl.useProgram(P.sign.p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.uniformMatrix4fv(s.uVP, false, VP); gl.uniform3fv(s.uEye, eye); gl.uniform1f(s.uTime, still ? 1 : t); gl.uniform1f(s.uFar, FAR); gl.uniform1f(s.uFlip, flip); gl.uniform1f(s.uDim, dim * 1.14); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, sign); gl.bindVertexArray(M.sign.a); gl.drawArrays(gl.TRIANGLES, 0, M.sign.n); gl.depthMask(true); gl.disable(gl.BLEND); };
    pass(1); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(P.road.p); common(P.road.u); gl.uniform4f(P.road.u.uAt, 0, 0, 0, 0); gl.uniform1f(P.road.u.uFlip, 0); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(M.road.a); gl.drawArrays(gl.TRIANGLES, 0, M.road.n); gl.disable(gl.BLEND); pass(0);
    if (!still) { const s = P.snow.u; gl.useProgram(P.snow.p); gl.bindVertexArray(P.none); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.uniformMatrix4fv(s.uVP, false, VP); gl.uniform3fv(s.uEye, eye); gl.uniform1f(s.uTime, t); gl.uniform1f(s.uPx, H); gl.uniform1f(s.uRain, snow ? 0 : 1); gl.uniform1f(s.uDim, Math.min(0.9, dim * 1.3)); gl.drawArrays(snow ? gl.POINTS : gl.LINES, 0, LITE ? 420 : 900); gl.depthMask(true); gl.disable(gl.BLEND); }
    gl.bindVertexArray(null);
  }
  // same rules as the painted city: 30 fps on phones and tablets, and it stops while something full-screen covers it
  function frame(t) {
    raf = 0; if (!on || lost || !ready || document.hidden) return; if (held || document.querySelector('.ov, .dr-arena, .clip, .inspect')) { setTimeout(go, held ? 200 : 600); last = 0; return; }
    if (reduce()) { draw(t, 1000); setTimeout(go, 1500); return; } if (LITE && t - last < 31) { raf = requestAnimationFrame(frame); return; }
    const raw = t - (last || t), dt = Math.min(60, raw); last = t; draw(t, dt); frames++; if (raw > 0 && raw < 400) { slow = raw > (LITE ? 45 : 30) ? slow + raw : Math.max(0, slow - raw); if (slow > 1800 && scale > 0.45) { scale *= 0.8; slow = 0; } } raf = requestAnimationFrame(frame);
  }
  const go = () => { if (on && !raf && !lost) raf = requestAnimationFrame(frame); };
  try { setup(); } catch (e) { console.error(e); return null; }
  cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; }); cv.addEventListener('webglcontextrestored', () => { lost = false; try { setup(); go(); } catch (e) { console.error(e); } });
  addEventListener('resize', go); addEventListener('scroll', go, { passive: true }); addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }, { passive: true }); document.addEventListener('visibilitychange', () => { last = 0; go(); });
  document.fonts?.load?.('400 40px "Dela Gothic One"', SIGNS.join('')).then(() => { if (!lost && sign) { gl.bindTexture(gl.TEXTURE_2D, sign); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas()); gl.generateMipmap(gl.TEXTURE_2D); } }).catch(() => {}); go();
  return { three: true, snow(v) { if (snow === !!v) return; snow = !!v; if (!lost) world(); go(); }, refresh() { on = true; go(); }, wake: go, hold(v) { held = !!v; if (!held) go(); }, draw, get info() { return { scale, frames }; } };
};
