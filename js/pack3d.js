/* SHŌKAN · The foil pack as a real 3D object. It is a second scene inside js/card3d.js: same canvas, lamps, glow and quality control.
   const s = Pack3D(view); await s.setup({ pk, god, skin, cover, n, tier }); view.scene = s;
   Pack space: 1.2 wide, 1.824 tall, middle at 0,0, cards 1 wide. The tear is a height for every x (`line`), so it follows the finger. */
'use strict';
window.Pack3D = function (v) {
  const K = v.kit, { gl, P, fl } = K, HX = 0.6, HY = 0.912, NL = 24, CARD_Z = 0.023, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), io = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

  // ---------- shaders ----------
  const NOISE = `float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }`;
  const LINE = `uniform float uLn[25]; uniform float uFront,uDir,uTorn;
  float ln(float x){ float k=clamp((x/1.2+.5)*24.,0.,23.999); int i=int(k); return mix(uLn[i],uLn[i+1],fract(k)); }`;
  const VS = `#version 300 es
  precision highp float; precision highp int; layout(location=0) in vec2 aQ; layout(location=1) in float aS;
  uniform mat4 uVP; uniform mat3 uR,uSR; uniform vec3 uC,uSC,uS0; uniform int uPiece; uniform float uOpen,uCurl,uCrush,uCrum; uniform vec4 uPress; ${LINE}
  out vec2 vQ; out vec3 vW,vN,vT; flat out float vS; ${NOISE}
  vec3 pos(vec2 q,float s){
    float ax=abs(q.x)/.6, iy=clamp((.827-abs(q.y))/.20,0.,1.), vy=1.-pow(1.-iy,2.3);
    float z=.066*pow(max(1.-pow(ax,6.),0.),.6)*vy; z*=1.+.05*sin(q.x*8.+q.y*2.6+s)+.03*sin(q.y*9.-q.x*5.);
    vec2 pd=q-uPress.xy; if(s>0.) z-=uPress.z*exp(-dot(pd,pd)*16.);
    vec3 p=vec3(q.x*(1.-.012*vy),q.y,z*s);
    p.z+=uCrush*(noise(q*5.+3.)-.5)*.10*vy; p.x+=uCrush*(noise(q.yx*4.+9.)-.5)*.05;
    if(uTorn>.5){ float l=ln(q.x), b=(uFront-q.x)*uDir;
      if(uPiece==0){ float o=smoothstep(0.,.45,b)*uOpen*(1.-ax*ax*ax*ax), e=exp(-max(l-q.y,0.)*6.5); p.z+=s*o*(.11+.05*noise(vec2(q.x*7.,s*3.)))*e; p.y-=o*.03*e; }
      else if(b>0.){ float m=2.5/uCurl, t=min(b,m)*uCurl, ex=max(b-m,0.); vec3 N=vec3(uDir*sin(t),0.,cos(t)); float zz=p.z*mix(1.,.45,smoothstep(0.,.3,b));
        p=vec3(p.x+uDir*b-uDir*(sin(t)/uCurl+ex*cos(t)),p.y+b*b*.20,(1.-cos(t))/uCurl+ex*sin(t))+N*zz; p.y+=.02*sin(b*14.)*smoothstep(0.,.4,b); } }
    if(uPiece==1) p=uSR*(p-uS0)+uS0+uSC;
    if(uCrum>0.){ p.xy*=1.-.52*uCrum*vec2(.9,1.); p+=uCrum*vec3(noise(q*4.+s)-.5,noise(q*4.+7.)-.5,noise(q*3.3+s*2.)-.5)*vec3(.42,.42,.75); }
    return p; }
  void main(){ vQ=aQ; vS=aS; const float e=.006; vec2 q=aQ; vec3 p=pos(q,aS), x=pos(q+vec2(q.x>0.?-e:e,0),aS)-p, y=pos(q+vec2(0,q.y>0.?-e:e),aS)-p; if(q.x>0.) x=-x; if(q.y>0.) y=-y;
    vT=uR*x/e; vN=uR*cross(x,y)*aS/(e*e); vW=uR*p+uC; gl_Position=uVP*vec4(vW,1.); }`;
  const FS = `#version 300 es
  precision highp float; precision highp int; in vec2 vQ; in vec3 vW,vN,vT; flat in float vS; out vec4 o;
  uniform sampler2D tFace,tMat,tWr; uniform int uPiece,uSkin; uniform vec3 uEye,uGlowC; uniform vec3 uL[3],uLc[3]; uniform float uTime,uCrush,uCrum,uGlow,uDim; uniform vec4 uPress; ${LINE}
  ${K.LIB}
  float jag(float x){ return (noise(vec2(x*46.,2.))-.5)*.034+(noise(vec2(x*170.,5.))-.5)*.014; }
  void main(){
    float zz=abs(fract(vQ.x*18.3333+.5)-.5)*.055; if(abs(vQ.y)>.912-zz) discard;
    float d=9., b=-1.; if(uTorn>.5){ b=(uFront-vQ.x)*uDir; float l=ln(vQ.x)+jag(vQ.x); d=vQ.y-l; if(uPiece==0?d>0.:d<=0.) discard; }
    float torn=step(0.,b), nearT=torn*exp(-abs(d)*8.);
    vec3 V=normalize(uEye-vW), N0=normalize(vN); bool inside=dot(N0,V)<0.; if(inside) N0=-N0;
    vec2 uv=vec2(vS*vQ.x/1.2+.5,.5-vQ.y/1.824);
    vec4 wr=texture(tWr,vec2(vQ.x/1.2+.5+(vS<0.?.31:0.),vQ.y/1.824+.5))*2.-1.;
    vec2 pd=vQ-uPress.xy; float cr=clamp(uCrush+uCrum+nearT*.75+uPress.z*9.*exp(-dot(pd,pd)*9.),0.,1.);
    vec2 g=wr.rg*1.05*(1.-.4*cr)+wr.ba*cr*1.25; float seal=smoothstep(.820,.832,abs(vQ.y)); g*=1.-.75*seal; g.x+=seal*cos(vQ.x*330.)*.42; g.y+=smoothstep(.018,.0,abs(abs(vQ.y)-.826))*.5*sign(vQ.y);
    vec3 T=normalize(vT-N0*dot(vT,N0)), B=cross(N0,T); if(dot(cross(T,B),N0)<0.) B=-B; vec3 n=normalize(N0-T*g.x*(inside?-1.:1.)-B*g.y);
    vec3 R=reflect(-V,n); float nv=max(dot(n,V),.03);
    vec3 al=toLin(texture(tFace,uv).rgb); vec3 mt=texture(tMat,uv).rgb; float metal=mt.r, rough=.16, lum=dot(al,vec3(.3,.59,.11)); vec3 tint=al; float rain=.07+.22*mt.g;
    if(uSkin==1){ al=mix(vec3(lum),al,.40)*.42; tint=al*.6+.02; metal*=.45; rough=.5; rain=0.; }
    else if(uSkin==2){ float t=smoothstep(.07,.62,lum); al=mix(vec3(.012),vec3(.86,.84,.78),t); tint=al; metal*=.25; rough=.36; rain=0.; }
    else if(uSkin==3){ al=vec3(smoothstep(-.04,.75,lum)); tint=al*.85+vec3(.17,.18,.21); metal=max(metal,.72); rough=.07; rain=.10; }
    else if(uSkin==4){ float t=smoothstep(-.05,.70,lum); al=mix(vec3(.085,.034,.004),vec3(1.,.70,.22),t); tint=al*.85+vec3(.24,.14,.03); metal=max(metal,.62); rough=.12; rain=.05; }
    else if(uSkin==5){ tint=mix(al,vec3(.6),.25); metal=max(metal,.55); rain=.75; }
    else if(uSkin==6){ tint=mix(al,vec3(1.,.8,.45),.35); metal=max(metal,.55); rain=.70; }
    if(inside){ al=vec3(.52,.53,.58); tint=vec3(.66,.67,.74); metal=.82; rough=.22; rain=.25; }
    vec3 dif=vec3(.38); for(int i=0;i<3;i++) dif+=uLc[i]*max(dot(n,normalize(uL[i]-vW)),0.)*(i==0?.62:.22);
    vec3 c=al*dif*(1.-metal*.62);
    vec3 e=env(R,rough+.10); c+=e*mix(vec3(.04),tint*1.05+.02,metal)+tint*metal*.10;
    c+=env(R,.16)*fresnel(vec3(uSkin==1?.02:.035),nv)*(uSkin==1?.25:.45);
    for(int i=0;i<3;i++){ vec3 h=normalize(normalize(uL[i]-vW)+V); c+=uLc[i]*min(ggx(max(dot(n,h),0.),rough*1.1+.05),3.)*mix(vec3(.015),tint*.14+.012,metal)*max(dot(n,normalize(uL[i]-vW)),0.); }
    if(rain>0.){ vec3 rb=vec3(0); for(int i=0;i<3;i++){ vec3 h=normalize(uL[i]-vW)+V; rb+=grating(vec2(dot(h,T),dot(h,B))+g*1.3,normalize(vec2(1.,.55)),1900.,4.)*uLc[i]; } c+=rb*rain*(.05+tint*.6)*(.35+.65*metal); }
    // torn foil shows its bright plastic core along the rip
    if(torn>.5){ float w=.010+.012*noise(vec2(vQ.x*60.,8.)); float ed=1.-smoothstep(w*.55,w,abs(d)); c=mix(c,vec3(.95,.95,1.)*(.55+.45*dif),ed*.92); }
    // light from the open pack catches the inside of the foil
    if(uGlow>0.){ float up=uPiece==0?exp(-max(-d,0.)*(inside?2.2:16.)):exp(-max(d,0.)*4.); c+=uGlowC*uGlow*torn*up*(inside?1.5:.10)*(.6+.4*max(dot(n,V),0.)); }
    c*=uDim; c*=1.-.25*smoothstep(.75,1.,abs(vQ.x)/.6)*(1.-metal); o=vec4(c,1.); }`;
  // the wrinkle map: folds that fan out of the seals (rg), and the sharp facets foil keeps once it has been handled (ba)
  const WR = `#version 300 es
  precision highp float; precision highp int; in vec2 u; out vec4 o; ${NOISE}
  float tri(float x){ return abs(fract(x)-.5)*2.; }
  float A(vec2 q){ float h=0.; for(int k=0;k<2;k++){ float sg=k==0?1.:-1., s=.827-q.y*sg; if(s<0.) continue; float x=q.x*(1.-s*.30)+(noise(vec2(q.x*4.,s*3.+sg))-.5)*.10*s; for(int j=0;j<2;j++){ float f=j==0?13.:27., X=x*f+sg*3.+float(j)*7., id=floor(X), r=hash(vec2(id,sg*5.+float(j))); float len=mix(.06,j==0?.62:.26,r*r); float a=pow(max(1.-s/len,0.),1.4)*smoothstep(0.,.03,s); float t=1.-tri(X); h+=a*t*t*(3.-2.*t)*(j==0?.021:.008)*(.5+r); } }
    h+=(noise(q*3.1+4.)-.5)*.034+(noise(q*7.+1.)-.5)*.010; float ax=abs(q.x)/.6; h+=pow(ax,5.)*(noise(vec2(q.y*13.,sign(q.x)*3.))-.5)*.035;
    for(int i=0;i<6;i++){ float a=hash(vec2(float(i),3.))*3.14, c=(hash(vec2(float(i),7.))-.5)*1.1; vec2 n=vec2(cos(a),sin(a)); float dd=dot(q,n)-c+(noise(q*5.+float(i)*3.)-.5)*.06; float m=smoothstep(.25,.6,noise(q*2.2+float(i)*9.)); h+=.0045*m*exp(-abs(dd)*42.)*(i%2==0?1.:-1.); }
    return h; }
  float C(vec2 q){ q+=.075*vec2(noise(q*3.+2.)-.5,noise(q*3.+8.)-.5); float h=0.,a=.030; for(int i=0;i<9;i++){ float t=hash(vec2(float(i),11.))*3.1416, f=1.5+float(i)*.78; vec2 n=vec2(cos(t),sin(t)); float w=noise(q*1.8+float(i)*5.)*1.1; h+=a*tri(dot(q,n)*f+w+float(i)*.37); a*=.86; } return h; }
  void main(){ vec2 q=(u-.5)*vec2(1.2,1.824); const float e=.0022; float a=A(q), c=C(q); vec2 g1=vec2(A(q+vec2(e,0))-a,A(q+vec2(0,e))-a)/e, g2=vec2(C(q+vec2(e,0))-c,C(q+vec2(0,e))-c)/e; o=clamp(vec4(g1,g2)*.5+.5,0.,1.); }`;
  // light pouring out of the opening
  const SV = `#version 300 es
  layout(location=0) in vec2 aQ; uniform mat4 uVP; uniform mat3 uR; uniform vec3 uC; uniform float uZ; out vec2 vQ; void main(){ vQ=vec2(aQ.x*4.4,aQ.y*3.6+1.5); gl_Position=uVP*vec4(uR*vec3(vQ,uZ)+uC,1.); }`;
  const SF = `#version 300 es
  precision highp float; precision highp int; in vec2 vQ; out vec4 o; uniform vec3 uGlowC; uniform float uGlow,uTime,uReach,uRain,uMean; ${LINE} ${NOISE}
  void main(){ vec2 S=vec2(0.,uMean-1.05), D=vQ-S; if(D.y<=.02) discard; float x0=S.x+D.x*(uMean-S.y)/D.y, up=vQ.y-ln(clamp(x0,-.6,.6)), b=(uFront-x0)*uDir;
    float m=smoothstep(0.,.16,b)*(1.-smoothstep(.46,.60,abs(x0))); float a=atan(D.x,D.y); float r=.34+.55*pow(.5+.5*sin(a*34.+uTime*.9),2.)+.42*pow(.5+.5*sin(a*57.-uTime*1.3+2.),3.)+.25*noise(vec2(a*20.,uTime*.6));
    float f=up>0.?exp(-up*uReach)*(1.-smoothstep(1.1,2.3,up)):exp(up*5.); float core=exp(-abs(up)*11.); vec3 col=uGlowC; if(uRain>0.) col=mix(col,.5+.5*cos(6.283*(a*1.3+uTime*.12+vec3(0.,.33,.67))),uRain);
    float mote=0.; for(int k=0;k<2;k++){ vec2 q=vQ*(9.+float(k)*7.)+vec2(sin(uTime*.4+float(k)*2.)*.6,-uTime*(1.1+float(k)*.7)); vec2 i=floor(q); float h=hash(i+float(k)*9.); if(h>.80) mote+=smoothstep(.16,.0,length(fract(q)-.25-.5*vec2(hash(i+2.),hash(i+5.))))*(.5+.5*sin(uTime*4.*h+h*30.)); }
    o=vec4((col*(r*f*.95+mote*f*1.6)+mix(col,vec3(1.),.7)*core*1.1)*m*uGlow,0.); }`;
  const PK = K.prog(VS, FS), PW = K.prog(K.QV, WR), PS = K.prog(SV, SF);

  // ---------- meshes ----------
  const NX = 44, NY = 66, vao = gl.createVertexArray(); let count = 0;
  { const vd = [], ix = []; for (const s of [1, -1]) { const o = vd.length / 3; for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) vd.push(HX * Math.sin((i / NX - 0.5) * Math.PI), HY * Math.sin((j / NY - 0.5) * Math.PI * 0.82) / Math.sin(Math.PI * 0.41), s); for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = o + j * (NX + 1) + i, b = a + 1, c = a + NX + 1, d = c + 1; ix.push(a, b, d, a, d, c); } }
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vd), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 12, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 12, 8); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW); count = ix.length; }
  const sao = gl.createVertexArray(); gl.bindVertexArray(sao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, 0.5]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0); gl.bindVertexArray(null);
  { const w = 768, h = 1152, t = K.mkt(w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, t.f); gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.useProgram(PW.p); gl.bindVertexArray(K.qao); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, t.t); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT); K.tex.wr = t.t; }

  // ---------- printing the pack ----------
  const W = 1000, H = 1520, mixc = (a, b, k) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join(''), rgba = (h, a) => `rgba(${[1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).join(',')},${a})`;
  const RB = ['#ff2e88', '#ffe14d', '#3dff9a', '#22e4ff', '#b66bff', '#ff2e88'];
  const rays = (g, x, y, n, frac, col, r = 1700) => { g.fillStyle = col; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; g.beginPath(); g.moveTo(x, y); g.arc(x, y, r, a, a + (Math.PI * 2 * frac) / n); g.fill(); } };
  const rnd = (i) => { const x = Math.sin(i * 127.1) * 43758.5453; return x - Math.floor(x); };
  const stripes = (g, ang, step, w, col, off = 0) => { g.save(); g.translate(W / 2, H / 2); g.rotate(ang); g.fillStyle = col; for (let x = -1200 + off; x < 1200; x += step) g.fillRect(x, -1200, w, 2400); g.restore(); };
  const MOTIF = {
    std: (g, c) => { rays(g, 500, 560, 26, 0.3, rgba(c, 0.30)); },
    feat: (g, c) => { g.strokeStyle = rgba(c, 0.42); g.lineWidth = 4; for (let r = 60; r < 1300; r += 48) { g.beginPath(); g.arc(500, 560, r, 0, 7); g.stroke(); } },
    battle: (g, c) => { stripes(g, 0.56, 150, 12, rgba(c, 0.6)); stripes(g, 0.56, 150, 30, rgba('#ffc878', 0.16), 60); stripes(g, 0.56, 52, 3, rgba('#ffc878', 0.22)); },
    romance: (g) => { for (let i = 0; i < 120; i++) { g.save(); g.translate(rnd(i) * W, rnd(i + 500) * H); g.rotate(rnd(i + 900) * 6); const s = 10 + rnd(i + 300) * 20; g.fillStyle = `rgba(255,${150 + rnd(i) * 60 | 0},${200 + rnd(i) * 30 | 0},${0.35 + rnd(i + 70) * 0.5})`; g.beginPath(); g.moveTo(0, -s); g.quadraticCurveTo(s, -s * 0.2, 0, s); g.quadraticCurveTo(-s, -s * 0.2, 0, -s); g.fill(); g.restore(); } },
    comedy: (g, c) => { for (let y = 0; y < H; y += 62) for (let x = ((y / 62) % 2) * 31; x < W; x += 62) { g.fillStyle = rgba(c, 0.18 + 0.4 * (y / H)); g.beginPath(); g.arc(x, y, 6 + 13 * (y / H), 0, 7); g.fill(); } },
    fantasy: (g, c) => { for (let i = 0; i < 260; i++) { const s = 1.5 + rnd(i + 50) ** 4 * 9, x = rnd(i) * W, y = rnd(i + 500) * H; g.fillStyle = i % 3 ? '#fff' : '#e6ccff'; g.globalAlpha = 0.35 + 0.6 * rnd(i + 9); g.beginPath(); g.moveTo(x, y - s * 2); g.quadraticCurveTo(x, y, x + s * 2, y); g.quadraticCurveTo(x, y, x, y + s * 2); g.quadraticCurveTo(x, y, x - s * 2, y); g.quadraticCurveTo(x, y, x, y - s * 2); g.fill(); } g.globalAlpha = 1; },
    dark: (g, c) => { g.strokeStyle = rgba(c, 0.7); for (let i = 0; i < 16; i++) { let x = rnd(i) * W, y = -20; g.lineWidth = 1.5 + rnd(i + 40) * 4; g.beginPath(); g.moveTo(x, y); while (y < H + 40) { x += (rnd(i * 31 + y) - 0.5) * 190; y += 40 + rnd(i + y) * 90; g.lineTo(x, y); } g.stroke(); } },
    scifi: (g, c) => { g.strokeStyle = rgba(c, 0.32); g.lineWidth = 2.5; for (let x = 20; x < W; x += 60) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } for (let y = 10; y < H; y += 60) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); } g.strokeStyle = rgba(c, 0.95); g.fillStyle = c; g.lineWidth = 6; for (let i = 0; i < 16; i++) { const x = 20 + 60 * (rnd(i) * 16 | 0), y = 10 + 60 * (rnd(i + 77) * 25 | 0), l = 60 * (1 + (rnd(i + 5) * 4 | 0)); g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + l); g.lineTo(x + 60, y + l + 60); g.stroke(); g.beginPath(); g.arc(x, y, 11, 0, 7); g.fill(); } },
    sports: (g, c) => { for (let i = 0; i < 70; i++) { const y = rnd(i) * H, h = 3 + rnd(i + 3) * 12, l = 200 + rnd(i + 9) * 900; const q = g.createLinearGradient(0, 0, l, 0); q.addColorStop(0, rgba(c, 0.6)); q.addColorStop(1, rgba(c, 0)); g.save(); g.translate(0, y); g.transform(1, -0.12, 0, 1, 0, 60); g.fillStyle = q; g.fillRect(0, 0, l, h); g.restore(); } },
    prem: (g, c) => { stripes(g, 0.785, 62, 4, rgba(c, 0.55)); stripes(g, -0.785, 62, 4, rgba(c, 0.55)); },
    season: (g, c) => { for (let i = 0; i < 110; i++) { g.save(); g.translate(rnd(i) * W, rnd(i + 500) * H); g.rotate(rnd(i + 900) * 6); const s = 8 + rnd(i + 300) * 22; g.fillStyle = rgba(i % 2 ? c : '#ffd278', 0.3 + 0.5 * rnd(i + 70)); g.beginPath(); g.moveTo(0, -s); g.quadraticCurveTo(s * 0.9, 0, 0, s); g.quadraticCurveTo(-s * 0.9, 0, 0, -s); g.fill(); g.restore(); } },
    xmas: (g) => { g.fillStyle = '#fff'; for (let i = 0; i < 170; i++) { g.globalAlpha = 0.25 + 0.6 * rnd(i + 9); g.beginPath(); g.arc(rnd(i) * W, rnd(i + 500) * H, 2.5 + rnd(i + 50) ** 2 * 11, 0, 7); g.fill(); } g.globalAlpha = 1; g.strokeStyle = 'rgba(255,255,255,.62)'; g.lineWidth = 5; for (const [x, y, r] of [[80, 1010, 120], [925, 930, 90], [905, 1330, 150], [110, 1370, 80]]) for (let k = 0; k < 6; k++) { g.save(); g.translate(x, y); g.rotate((k * Math.PI) / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -r); for (const q of [0.45, 0.72]) { g.moveTo(0, -r * q); g.lineTo(r * 0.2, -r * (q + 0.17)); g.moveTo(0, -r * q); g.lineTo(-r * 0.2, -r * (q + 0.17)); } g.stroke(); g.restore(); } },
    god: (g) => { RB.forEach((c, i) => { g.save(); g.translate(500, 560); g.rotate((i * Math.PI) / 3); g.translate(-500, -560); rays(g, 500, 560, 6, 0.42, rgba(c, 0.5)); g.restore(); }); },
  };
  function paper(g, p, god) {
    const a = god ? '#3a2a06' : p.a, b = god ? '#1a0f02' : p.b, c = god ? '#ffd84d' : p.g; let q = g.createLinearGradient(0, 0, 500, H); q.addColorStop(0, mixc(a, c, 0.20)); q.addColorStop(0.5, mixc(a, b, 0.35)); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(0, 0, W, H);
    (MOTIF[god ? 'god' : p.k] || MOTIF.std)(g, c); q = g.createRadialGradient(500, 520, 100, 500, 520, 900); q.addColorStop(0, rgba(c, 0.42)); q.addColorStop(0.6, rgba(c, 0.10)); q.addColorStop(1, rgba(c, 0)); g.fillStyle = q; g.fillRect(0, 0, W, H);
    q = g.createLinearGradient(0, 820, 0, H); q.addColorStop(0, rgba(b, 0)); q.addColorStop(0.45, rgba(b, 0.72)); q.addColorStop(1, rgba(b, 0.88)); g.fillStyle = q; g.fillRect(0, 820, W, H - 820);
    for (const y of [0, H - 71]) { g.fillStyle = mixc(a, c, 0.55); g.fillRect(0, y, W, 71); g.fillStyle = rgba('#ffffff', 0.5); g.fillRect(0, y ? y : 68, W, 3); } return c;
  }
  const glow = (g, col, blur, f) => { g.save(); g.shadowColor = col; g.shadowBlur = blur; f(); g.shadowBlur = 0; f(); g.restore(); };
  const spaced = (g, t, x, y, sp) => { const ch = [...t], w = ch.map((c) => g.measureText(c).width + sp); let q = x - (w.reduce((a, b) => a + b, 0) - sp) / 2; g.textAlign = 'left'; ch.forEach((c, i) => { g.fillText(c, q, y); q += w[i]; }); };
  function printFront(p, god, img) {
    const [fc, g] = K.mkc(W, H), [mc, m] = K.mkc(W / 2, H / 2), c = paper(g, p, god), tag = god ? 'GOD PACK' : p.sub, kj = god ? '神' : p.kanji, one = [...kj].length < 2, win = [105, 128, 790, 760, 58];
    m.scale(0.5, 0.5); m.fillStyle = 'rgb(150,90,0)'; m.fillRect(0, 0, W, H); const rr = (q, x, y, w, h, r) => { q.beginPath(); q.roundRect ? q.roundRect(x, y, w, h, r) : q.rect(x, y, w, h); };
    g.save(); rr(g, ...win); g.clip(); g.fillStyle = '#0b0812'; g.fillRect(...win.slice(0, 4));
    if (god || !img) { const q = g.createConicGradient ? g.createConicGradient(0, 500, 508) : g.createLinearGradient(0, 128, W, 888); RB.forEach((x, i) => q.addColorStop(i / 5, god ? x : mixc(x, p.a, 0.6))); g.fillStyle = q; g.fillRect(...win.slice(0, 4)); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `400 ${one ? 480 : 300}px ${K.DISP}`; g.fillStyle = '#fff'; g.strokeStyle = '#1a0f02'; g.lineJoin = 'round'; g.lineWidth = 34; g.strokeText(kj, 500, 520); g.fillText(kj, 500, 520); }
    else { const k = Math.max(win[2] / img.width, win[3] / img.height), w = img.width * k, h = img.height * k, [sc, sg] = K.mkc(img.width * 2, img.height * 2); sg.imageSmoothingQuality = 'high'; sg.drawImage(img, 0, 0, sc.width, sc.height); g.imageSmoothingQuality = 'high'; g.drawImage(sc, win[0] + (win[2] - w) / 2, win[1] + (win[3] - h) * 0.16, w, h); const q = g.createLinearGradient(0, 560, 0, 888); q.addColorStop(0, rgba(p.b, 0)); q.addColorStop(1, rgba(p.b, 0.85)); g.fillStyle = q; g.fillRect(105, 560, 790, 330); }
    g.restore(); m.fillStyle = god ? 'rgb(120,200,0)' : 'rgb(74,40,0)'; rr(m, ...win); m.fill();
    glow(g, c, 40, () => { g.lineWidth = 14; g.strokeStyle = mixc(c, '#ffffff', 0.45); rr(g, ...win); g.stroke(); }); m.lineWidth = 16; m.strokeStyle = 'rgb(255,120,0)'; rr(m, ...win); m.stroke();
    const txt = (q, on) => { q.textBaseline = 'middle'; q.textAlign = 'center'; q.fillStyle = on; };
    txt(g, '#fff'); g.font = `400 ${one ? 300 : 236}px ${K.DISP}`; g.lineJoin = 'round'; g.save(); g.shadowColor = c; g.shadowBlur = 50; g.strokeStyle = god ? '#1a0f02' : p.b; g.lineWidth = 30; g.strokeText(kj, 500, 1010); g.restore(); { const q = g.createLinearGradient(0, 880, 0, 1140); q.addColorStop(0, '#ffffff'); q.addColorStop(1, mixc(c, '#ffffff', 0.55)); g.fillStyle = q; } g.fillText(kj, 500, 1010); txt(m, 'rgb(66,60,0)'); m.font = g.font; m.fillText(kj, 500, 1010);
    g.font = `400 84px ${K.DISP}`; const sp = g.measureText(tag).width + tag.length * 14 > 820 ? 2 : 14; g.fillStyle = god ? '#fff3b0' : mixc(c, '#ffffff', 0.35); glow(g, c, 18, () => spaced(g, tag, 500, 1210, sp)); m.fillStyle = 'rgb(110,80,0)'; m.font = g.font; spaced(m, tag, 500, 1210, sp);
    g.fillStyle = '#ffe14d'; rr(g, 345, 1296, 310, 82, 41); g.fill(); g.fillStyle = '#150e00'; g.font = `900 46px ${K.BODY}`; spaced(g, '5 CARDS', 500, 1339, 8);
    return [fc, mc];
  }
  function printBack(p, god) {
    const [fc, g] = K.mkc(W, H), [mc, m] = K.mkc(W / 2, H / 2), c = paper(g, p, god); m.fillStyle = 'rgb(150,90,0)'; m.fillRect(0, 0, W / 2, H / 2); m.scale(0.5, 0.5);
    g.fillStyle = 'rgba(0,0,0,.42)'; g.fillRect(0, 71, W, H - 142); const [lc, l] = K.mkc(1000, 1400); if (K.lines) l.drawImage(K.lines, 0, 0, 1000, 1400); l.globalCompositeOperation = 'source-in'; l.fillStyle = mixc(c, '#ffffff', 0.3); l.fillRect(0, 0, 1000, 1400);
    g.save(); g.beginPath(); g.arc(500, 560, 330, 0, 7); g.clip(); g.drawImage(lc, 0, -140); g.restore(); m.fillStyle = 'rgb(235,160,0)'; m.beginPath(); m.arc(500, 560, 330, 0, 7); m.fill();
    g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.font = `400 120px ${K.DISP}`; g.textAlign = 'center'; glow(g, c, 30, () => { g.fillText('召', 500, 496); g.fillText('喚', 500, 624); });
    g.font = `400 72px ${K.DISP}`; spaced(g, 'SHŌKAN', 500, 1010, 14); g.fillStyle = 'rgba(255,255,255,.86)'; g.font = `700 38px ${K.BODY}`; g.textAlign = 'center'; ['5 cards in every pack', 'Free to play. Never sold.', 'Made by a fan, with AI help'].forEach((t, i) => g.fillText(t, 500, 1100 + i * 54));
    g.fillStyle = '#f4f1ea'; g.fillRect(360, 1278, 280, 96); g.fillStyle = '#111'; for (let x = 376, i = 0; x < 622; i++) { const w = 2 + (rnd(i + 3) * 4 | 0) * 2; g.fillRect(x, 1288, w, 76); x += w + 3 + rnd(i + 44) * 6; } m.fillStyle = 'rgb(10,0,0)'; m.fillRect(360, 1278, 280, 96);
    const q = g.createLinearGradient(440, 0, 560, 0); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(0.5, 'rgba(0,0,0,.28)'); q.addColorStop(0.52, 'rgba(255,255,255,.20)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(440, 71, 120, H - 142); return [fc, mc];
  }

  // ---------- state ----------
  const SK = { std: 0, matte: 1, manga: 2, chrome: 3, gold: 4, prism: 5 }, line = new Float32Array(NL + 1); let S = null, key = '';
  async function setup(o) {
    const k = `${o.god ? 'god' : o.pk.k}|${o.cover || ''}`; const [img] = await Promise.all([o.god || !o.cover ? null : Promise.race([v.load(o.cover).catch(() => null), new Promise((r) => setTimeout(r, 900, null))]), K.ready, K.fonts((o.god ? '神GOD PACK' : o.pk.kanji + o.pk.sub) + 'SHŌKAN召喚5 CARDS')]);
    if (v.lost) return false; if (k !== key) { const f = printFront(o.pk, o.god, img), b = printBack(o.pk, o.god); K.upload('pkF', f[0]); K.upload('pkFm', f[1]); K.upload('pkB', b[0]); K.upload('pkBm', b[1]); key = img || o.god ? k : ''; }
    line.fill(0.62); S = { o, skin: o.god ? 6 : SK[o.skin] || 0, col: K.lin(o.god ? '#ffd84d' : o.pk.g), best: K.lin(o.tier), div: o.god || o.best >= 6 ? 1 : 0, rect: null, vr: [0, 0, 0], yaw: 0, pitch: 0, vy: 0, vp: 0, hx: 0, hy: 0, sx: 0, sy: 0, roll: 0, vx: 0, turn: null, press: [0, 0, 0, 0], crush: 0, tear: null, p: 0, pt: 0, front: 0, open: 0, free: null, glow: 0, lift: 0, vl: 0, shake: 0, lit: 0, flash: 0, ring: -1, dots: [], crum: 0, fall: 0, vf: 0, leave: null, cards: [], packs: Math.min(3, o.n - 1), t0: 0, inn: o.god ? 'slam' : 'rise', cam: null };
    const nc = 5; S.cards = Array.from({ length: nc }, (_, i) => ({ i, y: 0, x: 0, r: (i - 2) * 0.010 * (i % 2 ? 1 : -1), z: ((nc - 1) / 2 - i) * CARD_Z, st: 'in' })); return true;
  }
  // rotation from yaw, pitch and roll, column-major, same convention as the card
  const rot = (ya, pi, ro) => { const cy = Math.cos(ya), sy = Math.sin(ya), cp = Math.cos(pi), sp = Math.sin(pi), cr = Math.cos(ro), sr = Math.sin(ro); return [cy * cr, sp * sy * cr + cp * sr, -cp * sy * cr + sp * sr, -cy * sr, -sp * sy * sr + cp * cr, cp * sy * sr + sp * cr, sy, -sp * cy, cp * cy]; };
  const mm = (a, b) => { const o = []; for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) o.push(a[r] * b[c * 3] + a[3 + r] * b[c * 3 + 1] + a[6 + r] * b[c * 3 + 2]); return o; }, mv = (a, p) => [0, 1, 2].map((r) => a[r] * p[0] + a[3 + r] * p[1] + a[6 + r] * p[2]), I3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const lineAt = (x) => { const k = clamp((x / 1.2 + 0.5) * NL, 0, NL - 0.001), i = k | 0; return line[i] + (line[i + 1] - line[i]) * (k - i); };
  const mean = () => { let s = 0; for (let i = 2; i < NL - 1; i++) s += line[i]; return s / (NL - 3); };

  function step(dt, now) {
    const s = dt / 1000, T = v.opt.area(), R = S.rect; S.t0 ||= now;
    if (!R) S.rect = [T.x + T.w / 2, T.y + T.h / 2, T.h]; else [T.x + T.w / 2, T.y + T.h / 2, T.h].forEach((t, i) => { S.vr[i] += ((t - R[i]) * 90 - S.vr[i] * 17) * s; R[i] += S.vr[i] * s; });
    // turning it in your hand: it always comes back to face you
    if (!S.turn) { S.yaw += S.vy * dt; S.pitch += S.vp * dt; const f = Math.exp(-dt / 380); S.vy *= f; S.vp *= f; const home = Math.round(S.yaw / (Math.PI * 2)) * Math.PI * 2; if (Math.abs(S.vy) < 0.003) S.yaw += (home - S.yaw) * (1 - Math.exp(-dt / 190)); S.pitch *= Math.exp(-dt / 230); }
    const k = 1 - Math.exp(-dt / 90); S.sx += ((S.turn || S.tear?.on ? 0 : S.hx) - S.sx) * k; S.sy += ((S.turn || S.tear?.on ? 0 : S.hy) - S.sy) * k;
    const pr = S.press; pr[2] += (pr[3] - pr[2]) * (1 - Math.exp(-dt / 60)); S.crush = Math.max(S.crush * Math.exp(-dt / 2600), pr[2] * 1.2, S.crum);
    if (S.tear) {
      const t = S.tear; if (t.auto && S.pt < 1) S.pt = Math.min(1, S.pt + s * (t.fast || 1.7)); const was = S.p; S.p += (S.pt - S.p) * (1 - Math.exp(-dt / 38)); if (S.pt >= 1 && S.p > 0.985) S.p = 1; S.front = t.d * (-0.62 + S.p * 1.24);
      if (S.p > was) S.on?.rip?.(S.p - was, (S.p - was) / Math.max(s, 1e-3)); S.open += ((S.free ? 1 : 0.62) - S.open) * (1 - Math.exp(-dt / 160)); S.crush = Math.max(S.crush, 0.12 + 0.18 * S.p);
      if (S.p >= 1 && !S.free) { S.free = { t: 0, x: 0, y: 0, z: 0, vx: t.d * 1.7, vy: 1.9, vz: 1.3, a: 0, b: 0, c: 0 }; S.vl = 1.5; S.flash = 0.5; S.ring = 0; S.dots.push([1, 0, 170]); S.on?.torn?.(); }
    }
    const f = S.free; if (f) { f.t += s; f.vy -= 5.2 * s; f.vx *= Math.exp(-s * 0.9); f.x += f.vx * s; f.y += f.vy * s; f.z += f.vz * s; const d = S.tear.d; f.a += d * 2.6 * s; f.b += 1.7 * s; f.c -= d * 3.4 * s; }
    const gt = S.tear ? Math.min(1, S.p * 1.5) * (f ? 1 : 0.8) + S.lit * (0.8 + 0.35 * Math.sin(now / 45)) : 0; S.glow += ((S.crum > 0 || S.leave ? 0 : gt) - S.glow) * (1 - Math.exp(-dt / 110));
    if (f) { const lt = S.o.n > 1 ? 0.05 : 0.13; S.vl += ((lt - S.lift) * 130 - S.vl * 13) * s; S.lift += S.vl * s; }
    S.flash *= Math.exp(-dt / 90); if (S.ring >= 0) { S.ring += s / 0.8; if (S.ring > 1) S.ring = -1; } S.dots.forEach((q) => (q[1] += s)); S.dots = S.dots.filter((q) => q[1] < 2.4); S.kick = (S.kick || 0) * Math.exp(-dt / 130);
    if (S.leave) { S.leave.t += s; const t = S.leave.t; if (S.leave.crumple) S.crum = io(t / 0.34); if (t > S.leave.wait) { S.vf -= 9 * s; S.fall += S.vf * s; S.roll += s * 1.6; } }
  }
  const E0 = { gather: 0, split: 0, ring: 0 };
  function camera() {
    const { RW, RH, CW, CH } = K.view(), asp = RW / RH, Dz = (HY * fl * CH) / Math.max(20, S.rect[2]), at = [(S.rect[0] / CW) * 2 - 1, 1 - (S.rect[1] / CH) * 2], n = 0.1, fa = 60;
    const VP = new Float32Array([fl / asp, 0, 0, 0, 0, fl, 0, 0, 0, 0, (fa + n) / (n - fa), -1, 0, 0, (2 * fa * n) / (n - fa) - Dz * ((fa + n) / (n - fa)), Dz]); VP[8] -= at[0]; VP[12] += Dz * at[0]; VP[9] -= at[1]; VP[13] += Dz * at[1]; return (S.cam = { asp, Dz, at, VP, CW, CH });
  }
  // screen (centre x, centre y, width of a card there) <-> the world
  const toWorld = (x, y, w) => { const c = S.cam, dep = (fl * c.CH) / (2 * w); return [(((x / c.CW) * 2 - 1 - c.at[0]) * c.asp * dep) / fl, ((1 - (y / c.CH) * 2 - c.at[1]) * dep) / fl, c.Dz - dep]; };
  const toScreen = (p) => { const c = S.cam, dep = c.Dz - p[2]; return [(((fl / c.asp) * p[0]) / dep + c.at[0] + 1) * 0.5 * c.CW, (1 - ((fl * p[1]) / dep + c.at[1])) * 0.5 * c.CH, (fl * c.CH) / (2 * dep)]; };
  const toPack = (x, y) => { const h = S.rect ? S.rect[2] : 1; return [((x - (S.rect?.[0] || 0)) / h) * HY * 2, (-(y - (S.rect?.[1] || 0)) / h) * HY * 2]; };

  function draw(now, dt) {
    if (!S) return; step(dt, now); const c = camera(), T = now / 1000, age = (now - S.t0) / 1000, Rl = !S.turn && !S.tear?.on ? 1 : 0.4;
    // arriving
    let ez = 0, ey = 0, eya = 0, epi = 0; if (S.inn === 'rise') { const e = 1 - (1 - clamp(age / 0.55, 0, 1)) ** 3; ez = -0.5 * (1 - e); eya = -0.7 * (1 - e); epi = 0.25 * (1 - e); }
    else { const q = clamp(age / 0.42, 0, 1) ** 3; ez = c.Dz * 0.55 * (1 - q); ey = 0.5 * (1 - q); epi = -0.7 * (1 - q); if (q >= 1 && !S.landed) { S.landed = 1; S.kick = 1; S.flash = 0.9; S.ring = 0; S.dots.push([3, 0, 420]); S.on?.land?.(); } }
    const sh = S.shake, k1 = S.kick || 0, ya = S.yaw + eya + S.sx * 0.42 + Math.sin(T * 0.8) * 0.09 * Rl, pi = clamp(S.pitch + epi + S.sy * 0.34 + Math.sin(T * 0.6 + 1) * 0.05 * Rl, -1.2, 1.2), ro = S.roll + Math.sin(T * 0.47) * 0.012 + Math.sin(T * 71) * 0.016 * sh;
    const R = rot(ya, pi, ro), C = [Math.sin(T * 83) * 0.014 * sh + Math.sin(T * 60) * 0.05 * k1, ey + S.fall + Math.sin(T * 0.95) * 0.014 + Math.cos(T * 77) * 0.012 * sh + Math.cos(T * 52) * 0.04 * k1, ez];
    const L = [[-0.55 + S.hx * 0.7 + Math.sin(T * 0.5) * 0.3, 1.35 - S.hy * 0.5, 2.1], [-2.1, 0.25 + Math.sin(T * 0.37) * 0.3, 1.35], [2.1, -0.35, 1.45]], LC = [1.25, 1.18, 1.08, 1.15, 0.35, 0.75, 0.3, 0.85, 1.2];
    const lk = clamp((S.p - 0.35) / 0.6, 0, 1), bgc = S.col.map((x, i) => x + (S.best[i] - x) * lk * 0.8), gc = S.best.map((x) => 1 * (1 - lk) + x * lk * 1.5 + 0.12);
    K.begin(); const atA = [c.at[0] * c.asp, c.at[1]]; K.room(bgc, T, (HY * fl) / c.Dz, atA, { ...E0, ring: S.ring > 0 ? S.ring : 0 });
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.useProgram(PK.p); const u = PK.u; gl.bindVertexArray(vao);
    gl.uniformMatrix4fv(u.uVP, false, c.VP); gl.uniform3f(u.uEye, 0, 0, c.Dz); gl.uniform3fv(u.uL, L.flat()); gl.uniform3fv(u.uLc, LC); gl.uniform1i(u.uSkin, S.skin); gl.uniform3fv(u.uGlowC, gc); gl.uniform1fv(u.uLn, line); gl.uniform1f(u.uFront, S.front); gl.uniform1f(u.uDir, S.tear?.d || 1); gl.uniform1f(u.uOpen, S.open); gl.uniform1f(u.uCurl, S.free ? 3.1 - Math.min(1.3, S.free.t * 2) : 3.1); gl.uniform4fv(u.uPress, S.press); gl.uniformMatrix3fv(u.uSR, false, I3); gl.uniform3f(u.uSC, 0, 0, 0); gl.uniform3f(u.uS0, 0, (mean() + HY) / 2, 0.1); gl.uniform1i(u.tFace, 0); gl.uniform1i(u.tMat, 1); gl.uniform1i(u.tWr, 2);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, K.tex.wr); const bind = (a, b) => { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, K.tex[b]); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, K.tex[a]); };
    // the sheet nearer to you is nudged forward in depth, so the cards never poke through it
    const near = R[8] > 0, off = (0.08 * 0.1 / (c.Dz * c.Dz)) * 16777216; gl.enable(gl.POLYGON_OFFSET_FILL);
    const sheets = (piece) => { gl.uniform1i(u.uPiece, piece); gl.polygonOffset(0, near ? -off : 0); bind('pkF', 'pkFm'); gl.drawElements(gl.TRIANGLES, count / 2, gl.UNSIGNED_SHORT, 0); gl.polygonOffset(0, near ? 0 : -off); bind('pkB', 'pkBm'); gl.drawElements(gl.TRIANGLES, count / 2, gl.UNSIGNED_SHORT, count); };
    gl.uniformMatrix3fv(u.uR, false, R); gl.uniform3fv(u.uC, C); gl.uniform1f(u.uCrush, S.crush); gl.uniform1f(u.uCrum, S.crum); gl.uniform1f(u.uDim, 1); gl.uniform1f(u.uTorn, S.tear ? 1 : 0); gl.uniform1f(u.uGlow, S.glow); sheets(0);
    if (S.tear) { const f = S.free; if (!f || f.t < 1.5) { if (f) { gl.uniformMatrix3fv(u.uSR, false, rot(f.a, f.b, f.c)); gl.uniform3f(u.uSC, f.x, f.y, f.z); } gl.uniform1f(u.uCrum, 0); sheets(1); gl.uniformMatrix3fv(u.uSR, false, I3); gl.uniform3f(u.uSC, 0, 0, 0); } }
    // the rest of a multi-pack waits behind
    if (S.packs > 0 && !S.gone) { gl.uniform1f(u.uTorn, 0); gl.uniform1f(u.uGlow, 0); gl.uniform1f(u.uCrush, 0.05); gl.uniform1f(u.uCrum, 0); gl.uniform4f(u.uPress, 0, 0, 0, 0); for (let i = S.packs; i > 0; i--) { gl.uniform1f(u.uDim, 0.75 - i * 0.14); const r2 = rot(ya, pi, ro - 0.055 * i); gl.uniformMatrix3fv(u.uR, false, r2); const o = mv(R, [0.075 * i, 0.035 * i, -0.27 * i]); gl.uniform3f(u.uC, C[0] + o[0], C[1] + o[1], C[2] + o[2]); sheets(0); } }
    gl.disable(gl.POLYGON_OFFSET_FILL); drawCards(R, C, c, L, LC, T, dt);
    if (S.glow > 0.01) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); gl.useProgram(PS.p); const q = PS.u; gl.bindVertexArray(sao); gl.uniformMatrix4fv(q.uVP, false, c.VP); gl.uniformMatrix3fv(q.uR, false, R); gl.uniform3fv(q.uC, C); gl.uniform3fv(q.uGlowC, gc); gl.uniform1f(q.uTime, T); gl.uniform1f(q.uReach, S.lit ? 1.05 : S.free ? 1.7 : 2.3); gl.uniform1f(q.uRain, S.div * lk * 0.85); gl.uniform1f(q.uMean, mean()); gl.uniform1fv(q.uLn, line); gl.uniform1f(q.uFront, S.front); gl.uniform1f(q.uDir, S.tear?.d || 1); gl.uniform1f(q.uTorn, 1);
      for (const [z, a] of [[-0.075, 0.95], [0.085, 0.012]]) { gl.uniform1f(q.uZ, z); gl.uniform1f(q.uGlow, S.glow * a * (S.pulled ? 0.55 : 1)); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } gl.depthMask(true); gl.disable(gl.BLEND); }
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
    if (S.dots.length) { const m = toScreen(mv(R, [0, S.tear ? mean() : 0, 0]).map((x, i) => x + C[i])); K.sparks(S.dots, S.div ? [1.2, 1, 0.8] : bgc.map((x) => x + 0.25), c.asp, [((m[0] / c.CW) * 2 - 1) * c.asp, 1 - (m[1] / c.CH) * 2]); }
    K.post(bgc.map((x) => (x * 0.6 + 0.4) * (S.flash + (S.white || 0))), false);
  }

  function drawCards(R, C, c, L, LC, T, dt) {
    if (!S.tear) return; const p = P.card, u = p.u, s = dt / 1000; gl.enable(gl.CULL_FACE); gl.useProgram(p.p); gl.bindVertexArray(K.vao);
    ['art', 'base', 'mask', 'frost', 'back', 'backM'].forEach((q, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, K.tex[q] || null); gl.uniform1i(u[['tArt', 'tBase', 'tMask', 'tFrost', 'tBack', 'tBackM'][i]], i); });
    gl.uniformMatrix4fv(u.uVP, false, c.VP); gl.uniform1i(u.uFin, 0); gl.uniform1f(u.uTime, T); gl.uniform3fv(u.uTier, S.best); gl.uniform4f(u.uWin, 0, 0, 1, 1); gl.uniform3fv(u.uLc, LC); gl.uniform1f(u.uBurn, 1); gl.uniform3f(u.uBurnC, 0, 0, 0);
    for (const q of S.cards) {
      if (q.st === 'done' || q.st === 'wait') continue; let M, W3;
      const base = () => { const lo = [q.x, -0.105 + S.lift * (1 - 0.10 * q.i) + q.y - q.i * 0.004, q.z]; return [mm(R, rot(Math.PI, 0, -q.r)), mv(R, lo).map((x, i) => x + C[i])]; };
      if (q.st === 'in' || q.st === 'drag' || q.st === 'slide') {
        if (q.st === 'in') { q.y += ((q.want || 0) - q.y) * (1 - Math.exp(-dt / 70)); q.x *= Math.exp(-dt / 80); q.r += ((q.i - 2) * 0.010 * (q.i % 2 ? 1 : -1) - q.r) * (1 - Math.exp(-dt / 80)); }
        if (q.st === 'slide') { q.v = (q.v || 2.5) + 26 * s; q.y += q.v * s; }
        [M, W3] = base(); if (q.st === 'slide' && q.y > 0.98) { q.st = 'fly'; q.t = 0; q.from = toScreen(W3); q.r0 = q.r; }
      }
      if (q.st === 'fly') { // through the air to its place on the table
        q.t += s / q.ms; const t = clamp(q.t, 0, 1), e = 1 - (1 - t) ** 3, to = q.to(), lift = Math.sin(Math.PI * t), sx = q.from[0] + (to[0] - q.from[0]) * e, sy = q.from[1] + (to[1] - q.from[1]) * e - lift * 26, sw = q.from[2] + (to[2] - q.from[2]) * e;
        W3 = toWorld(sx, sy, sw * (1 + 0.42 * lift)); const lean = clamp((to[0] - q.from[0]) / 420, -1, 1); M = rot(Math.PI + lean * 0.75 * lift, -0.55 * lift, -(q.r0 * (1 - e) + lean * -0.35 * lift)); if (t >= 1) { q.st = 'done'; q.land?.(); continue; }
      }
      if (q.st === 'spray') { q.t += s; if (q.t < 0) continue; q.vel[1] -= 3.2 * s; q.pos = q.pos.map((x, i) => x + q.vel[i] * s); q.rot = q.rot.map((x, i) => x + q.spin[i] * s); W3 = q.pos; M = rot(Math.PI + 0.85 * Math.sin(q.rot[0]), q.rot[1], q.rot[2]); }
      if (c.Dz - W3[2] < 0.6) continue;
      const inv = (w) => { const x = w[0] - W3[0], y = w[1] - W3[1], z = w[2] - W3[2]; return [M[0] * x + M[1] * y + M[2] * z, M[3] * x + M[4] * y + M[5] * z, M[6] * x + M[7] * y + M[8] * z]; };
      gl.uniformMatrix3fv(u.uR, false, M); gl.uniform3fv(u.uC, W3); gl.uniform3fv(u.uEye, inv([0, 0, c.Dz])); gl.uniform3fv(u.uL, L.map(inv).flat()); for (const i of [1, 2]) { gl.uniform1i(u.uPart, i); gl.drawArrays(gl.TRIANGLES, K.parts[i][0], K.parts[i][1]); }
    }
    gl.disable(gl.CULL_FACE);
  }

  // ---------- what the game calls ----------
  const setLine = (x0, x1, y) => { // follow the finger: heights between the old and the new x, with a limit on how steep the rip can get
    const d = S.tear.d, a = clamp(Math.round((x0 / 1.2 + 0.5) * NL), 0, NL), b = clamp(Math.round((x1 / 1.2 + 0.5) * NL), 0, NL); let cur = line[a];
    for (let i = a; d > 0 ? i <= b : i >= b; i += d) { if (i !== a) cur += clamp(clamp(y, -0.42, 0.80) - cur, -0.085, 0.085); line[i] = cur; } for (let i = b; i >= 0 && i <= NL; i += d) line[i] = cur;
  };
  return {
    setup, draw, toPack, lineAt, get S() { return S; },
    begin(d, y) { if (S.tear) return; line.fill(clamp(y, -0.42, 0.80)); S.tear = { d, on: true, x: -d * 0.62 }; },
    pull(x, y) { const t = S.tear; if (!t || t.auto || S.free) return; if ((x - t.x) * t.d > 0) { setLine(t.x, x, y); t.x = x; S.pt = clamp((x * t.d + 0.62) / 1.24, S.pt, 1); if (S.pt > 0.93) t.auto = true; } },
    let() { if (S.tear) { S.tear.on = false; if (S.p > 0.38 || S.pt > 0.42) S.tear.auto = true; } },
    auto(fast) { if (!S.tear) { line.forEach((_, i) => (line[i] = 0.635 + Math.sin(i * 0.55) * 0.018)); S.tear = { d: 1, x: -0.62 }; } S.tear.on = false; S.tear.auto = true; S.tear.fast = fast; },
    burst(n) { const m = mv(I3, [0, mean() + 0.1, 0]); S.gone = true; S.white = 0; S.ring = 0; S.dots.push([S.div ? 3 : 1, 0, 460]); S.vf = 0; S.leave = { t: 0, wait: 0.05 };
      S.cards = Array.from({ length: n }, (_, i) => { const a = (i / n - 0.5) * 2.3 + (Math.random() - 0.5) * 0.3, sp = 2.4 + Math.random() * 2.6; return { i, st: 'spray', t: -i * 0.022, pos: [m[0], m[1] - 0.3, 0], vel: [Math.sin(a) * sp, Math.cos(a) * sp * 0.95 + 0.6, 1.2 + Math.random() * 4.2], rot: [Math.random() * 6, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 2], spin: [3 + Math.random() * 5, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 5] }; }); },
    leave() { S.leave = { t: 0, wait: 0.36, crumple: true }; S.vf = 1.6; S.lit = S.shake = 0; },
    send(i, to, ms, land) { const q = S.cards[i]; q.to = to; q.ms = ms; q.land = land; q.st = 'slide'; S.pulled = true; },
  };
};
