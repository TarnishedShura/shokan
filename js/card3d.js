/* SHŌKAN · A card as a real 3D object: WebGL2, no libraries.
   One mesh (front, back, edge), one material shader that knows every finish, a small glow pass on top.
   const v = Card3D(canvas, { back: 'art/back.svg', frost: 'art/frost.svg' });  v.show(card, 'h');  card = { id, name, native, img, t, rank, series, lv }
   v.opt is live: area() → {x, y, w, h} where the card should sit (canvas pixels), clear: true for a see-through canvas, still: no idle sway.
   v.enter(tier, fin) plays the entrance for that rarity; opt.onBeat('open' | 'hit') fires on its big moments. */
'use strict';
window.Card3D = function (canvas, opt = {}) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
  if (!gl) return null;
  const HDR = !!(gl.getExtension('EXT_color_buffer_half_float') || gl.getExtension('EXT_color_buffer_float')) && !!gl.getExtension('EXT_color_buffer_float') | 0;
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  const W = 1000, H = 1400, TH = ['#a3abbd', '#3ee08f', '#3aa0ff', '#b66bff', '#ffc53d', '#ff3d6e', '#ffd84d'], TK = ['並', '良', '稀', '極', '伝説', '神話', '神'];
  const FIN = { n: 0, h: 1, fa: 2, noir: 3, neon: 4, sig: 5, fas: 6, fr: 7 }, LABEL = { h: 'HOLO', fa: 'FULL ART', noir: 'ALT COLOR', neon: 'ALT COLOR', sig: 'SIGNED', fas: 'FULL ART SIGNED', fr: 'FROST' };
  const lin = (h) => [1, 3, 5].map((i) => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));

  // ---------- shaders ----------
  const VS = `#version 300 es
  layout(location=0) in vec3 aP; layout(location=1) in vec3 aN;
  uniform mat4 uVP; uniform mat3 uR; uniform vec3 uC; out vec3 vP; out vec3 vN;
  void main(){ vP=aP; vN=aN; gl_Position=uVP*vec4(uR*aP+uC,1.); }`;
  const LIB = `#define PI 3.14159265
  vec3 toLin(vec3 c){ return pow(max(c,0.),vec3(2.2)); }
  float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  vec2 hash2(vec2 p){ float n=hash(p); return vec2(n,hash(p+n+7.1)); }
  float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
  float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*noise(p); p=p*2.03+11.7; a*=.5; } return s; }
  // the room the card is in: dark, with three soft lamps that every shiny surface mirrors
  float lamp(vec3 d,vec3 c,vec3 up,vec2 sz,float r){ float k=dot(d,c); if(k<=.02) return 0.; vec3 t=normalize(cross(up,c)),u=cross(c,t); vec2 p=abs(vec2(dot(d,t),dot(d,u))/k)-sz; float e=.04+r*.9; return (1.-smoothstep(-e,e,p.x))*(1.-smoothstep(-e,e,p.y)); }
  vec3 env(vec3 d,float r){
    vec3 c=mix(vec3(.012,.010,.030),vec3(.055,.035,.10),smoothstep(-.6,.9,d.y));
    c+=vec3(2.1,2.0,1.85)*lamp(d,normalize(vec3(-.25,.75,.62)),vec3(1,0,0),vec2(.20,.62),r);
    c+=vec3(2.6,.35,1.25)*lamp(d,normalize(vec3(-.95,.05,.42)),vec3(0,1,0),vec2(.16,.9),r);
    c+=vec3(.25,1.75,2.4)*lamp(d,normalize(vec3(.95,-.05,.42)),vec3(0,1,0),vec2(.16,.9),r);
    c+=vec3(.9,.85,1.1)*lamp(d,normalize(vec3(.15,-.8,.6)),vec3(1,0,0),vec2(.12,.5),r)*.5;
    return c; }
  vec3 fresnel(vec3 f0,float c){ return f0+(1.-f0)*pow(1.-clamp(c,0.,1.),5.); }
  float ggx(float nh,float a){ float a2=a*a,d=nh*nh*(a2-1.)+1.; return a2/(PI*d*d); }
  // diffraction: light of each colour leaves a fine grating at its own angle, which is what makes real foil turn rainbow
  vec3 spectrum(float x){ if(x<0.||x>1.) return vec3(0); vec3 d=(x-vec3(.72,.46,.2))/vec3(.17,.15,.14); vec3 c=exp(-d*d); float v=(x-.04)/.08; c.r+=.22*exp(-v*v); return c; }
  vec3 grating(vec2 h,vec2 t,float d,float tight){ float u=abs(dot(h,t))*d,g=dot(h,vec2(-t.y,t.x)); vec3 c=vec3(0); for(int n=1;n<=5;n++) c+=spectrum((u/float(n)-400.)/300.)/(.7+.3*float(n)); return c*exp(-g*g*tight); }
  float glints(vec2 p,vec3 h,float s,float sharp,float spread){ vec2 q=p*s,i=floor(q); vec2 r=hash2(i),r2=hash2(i+31.7); vec3 n=normalize(vec3((r-.5)*spread,1.)); float k=pow(max(dot(n,h),0.),sharp); vec2 f=fract(q)-(.3+.4*r2); return k*smoothstep(.30*r.x+.06,0.,length(f)); }`;
  const FS = `#version 300 es
  precision highp float; in vec3 vP; in vec3 vN; out vec4 o;
  uniform sampler2D tArt,tBase,tMask,tFrost,tBack,tBackM; uniform int uPart,uFin; uniform float uTime; uniform vec3 uTier,uEye; uniform vec4 uWin; uniform mat3 uR; uniform vec3 uL[3]; uniform vec3 uLc[3]; uniform float uBurn; uniform vec3 uBurnC;
  float gB=9.;
  ${LIB}
  // a guess at depth: the character sits forward of the background
  float relief(vec2 a){ float hd=1.-smoothstep(.45,1.15,length((a-vec2(.5,.40))/vec2(.40,.34))); float bd=(1.-smoothstep(.22,.56,abs(a.x-.5)))*smoothstep(.45,.85,a.y); return max(hd,bd*.85); }
  vec2 cardUV(vec2 p){ return vec2(p.x+.5,.5-p.y/1.4); }
  vec2 artUV(vec2 c){ return (c-uWin.xy)/(uWin.zw-uWin.xy); }
  float inBox(vec2 a,float e){ vec2 d=smoothstep(vec2(-e),vec2(e),a)*smoothstep(vec2(-e),vec2(e),1.-a); return d.x*d.y; }
  float hgt(vec2 uv,float l){ return textureLod(tMask,uv,l).g; }
  vec4 fin(vec3 c){ if(gB<9.) c=mix(c,c*vec3(.25,.18,.16),exp(-gB*9.)*.8); c+=uBurnC*(exp(-gB*60.)*8.+exp(-gB*20.)*.9); return vec4(c,1.); }
  void main(){
    if(uBurn<1.){ vec2 bq=mat2(.8,-.6,.6,.8)*vP.xy; bq+=.10*vec2(fbm(bq*7.+1.7),fbm(bq*7.+9.2)); float nb=fbm(bq*5.5+3.)*.60+fbm(mat2(.6,.8,-.8,.6)*bq*21.)*.18+(vP.y/1.4+.5)*.34; gB=uBurn*1.09-nb+.02; if(gB<0.) discard; }
    vec3 V=normalize(uEye-vP), N=normalize(vN); vec2 uv=cardUV(vP.xy);
    if(uPart==2){ // the cut edge: layered paper, gilt on signed cards, ice on Frost
      vec3 R=uR*reflect(-V,N); float nv=max(dot(N,V),0.); vec3 c;
      if(uFin==5||uFin==6) c=env(R,.25)*vec3(1.,.74,.32)+vec3(.10,.065,.02);
      else if(uFin==7) c=env(R,.1)*.6+vec3(.25,.55,.85)*.5+pow(1.-nv,2.)*vec3(.5,.8,1.);
      else if(uFin==4) c=mix(vec3(1.,.06,.35),vec3(.05,.75,1.),step(0.,vP.z))*1.5;
      else { float s=smoothstep(.0,.22,abs(vP.z)/.011-.12); c=mix(vec3(.10,.09,.11),vec3(.60,.56,.50),s)*(.35+.4*max(N.y,0.))+env(R,.6)*.05; if(uFin==3) c*=vec3(.35,.28,.12); }
      o=fin(c); return; }
    float side=uPart==1?-1.:1.; vec3 F=vec3(0,0,side);
    vec3 hs[3]; for(int i=0;i<3;i++) hs[i]=normalize(uL[i]-vP);
    vec2 px=vec2(1./1000.,1./1400.);
    if(uPart==1){ // the back: ink with the summoning circle stamped in foil
      vec2 b=vec2(1.-uv.x,uv.y); float m=texture(tBackM,b).r; float hx=textureLod(tBackM,b+vec2(px.x*2.,0),1.).r-textureLod(tBackM,b-vec2(px.x*2.,0),1.).r, hy=textureLod(tBackM,b+vec2(0,px.y*2.),1.).r-textureLod(tBackM,b-vec2(0,px.y*2.),1.).r;
      vec3 n=normalize(vec3(hx*.5,hy*.5,-1.)); vec3 al=toLin(texture(tBack,b).rgb); vec3 R=uR*reflect(-V,n); vec3 c=al*(.55+.25*max(dot(F,hs[0]),0.)); vec3 foil=al*2.4*(env(R,.22)+.22); vec2 c0=vP.xy; float rr=length(c0)+1e-4; vec3 rb=vec3(0);
      for(int i=0;i<3;i++){ vec3 h=hs[i]+V; rb+=grating(h.xy,c0/rr,1900.,7.)*uLc[i]; }
      c=mix(c,foil+al*rb*1.3,m); vec3 Rc=uR*reflect(-V,F); c+=env(Rc,.12)*fresnel(vec3(.035),dot(F,V)); o=fin(c); return; }

    bool full=uFin==2||uFin==6; vec4 mk=texture(tMask,uv); float nv=max(dot(F,V),.05);
    // surface: embossed ink, engraved lines on full arts, ice on Frost
    vec2 g=vec2(hgt(uv+vec2(px.x*1.6,0),1.3)-hgt(uv-vec2(px.x*1.6,0),1.3), hgt(uv-vec2(0,px.y*1.6),1.3)-hgt(uv+vec2(0,px.y*1.6),1.3));
    vec3 n=vec3(-g*1.7,1.); float ice=0.,fr=0.;
    if(uFin==7){
      vec2 e=vec2(.0035,.0025); float ed=min(min(uv.x,1.-uv.x)*1.0,min(uv.y,1.-uv.y)*1.4);
      #define ICE(q) (texture(tFrost,q,1.2).r*.85+fbm((q)*vec2(13.,18.))*.55)
      fr=texture(tFrost,uv).r; float a0=ICE(uv),ax=ICE(uv+vec2(e.x,0)),ay=ICE(uv-vec2(0,e.y)); ice=smoothstep(.34,.0,ed+.10*fbm(uv*9.)-.05); n.xy+=-vec2(ax-a0,ay-a0)*mix(.45,2.3,ice); }
    // look through the surface at the picture, which sits below it
    vec2 dir=V.xy/max(V.z,.35); if(uFin==7) dir+=n.xy*1.3; float D=full?.085:(uFin==7?.055:.045), rel=full?.60:.45; vec2 q=vP.xy; float t=0.;
    for(int i=0;i<9;i++){ q=vP.xy-dir*t; float d=D*(1.-rel*relief(artUV(cardUV(q)))); t=mix(t,d,.7); }
    vec2 a=artUV(cardUV(q)); vec2 as=(a-.5)/1.12+.5; vec3 art=texture(tArt,as,-.35).rgb; float dep=relief(a);
    if(uFin==3){ float l=dot(art,vec3(.3,.59,.11)); art=mix(vec3(l),art,.42)*vec3(1.08,.98,.80); art=smoothstep(.02,1.,art); }
    if(uFin==4){ float l=dot(art,vec3(.3,.59,.11)); art=mix(art,mix(vec3(.10,.02,.30),mix(vec3(1.,.18,.55),vec3(.45,.95,1.),smoothstep(.35,.9,l)),smoothstep(.02,.75,l)),.42); art*=.86+.14*sin(uv.y*1400.*.9); }
    // the frame throws a shadow onto the picture below it
    float win=1.-texture(tBase,uv).a; vec2 sh=a-(hs[0].xy*.10)*vec2(1.,-1.); float shade=full?mix(.72,1.,inBox(a,.05)):mix(.30,1.,inBox(sh,.045));
    if(!full&&uFin!=7){ vec2 dt=fract(uv*vec2(200.,280.))-.5; float dots=smoothstep(.30,.22,length(dt)); art*=1.-.42*dots*smoothstep(.66,1.,a.y); }
    vec4 b=texture(tBase,uv); vec3 al=toLin(b.rgb+art*(1.-b.a)); al*=mix(1.,shade,1.-b.a);
    float lum=dot(al,vec3(.3,.59,.11)); float pic=(1.-b.a);
    if(full||uFin==2){ // fine engraved lines that follow the drawing, like a textured full-art card
      float ph=(uv.y*1.4+uv.x*.35)*620.+dep*20.+sin(uv.x*9.+uv.y*5.)*3.; float ln=cos(ph); float fw=1.-smoothstep(1.2,3.,fwidth(ph)); n.xy+=vec2(.35,1.)*ln*.16*fw*pic; }
    n=normalize(n); float metal=mk.b; vec3 R=uR*reflect(-V,n);
    // light
    vec3 dif=vec3(uFin==1||uFin==6?.44:.50); for(int i=0;i<3;i++) dif+=uLc[i]*max(dot(n,hs[i]),0.)*(i==0?.42:.16);
    vec3 c=al*dif*(1.-metal);
    float rough=uFin==0?.42:.24; bool gold=uFin==3||uFin==5||uFin==6; vec3 mc=(al*1.2+.02)*(gold?vec3(1.10,.86,.62):vec3(1.)); vec3 em=env(R,rough); em=mix(em,vec3(dot(em,vec3(.4,.4,.2))),gold?.72:.25); c+=metal*mc*(em*1.25+.26); for(int i=0;i<3;i++){ vec3 h=normalize(hs[i]+V); c+=metal*mc*mix(uLc[i],vec3(dot(uLc[i],vec3(.4,.4,.2))),gold?.7:.2)*ggx(max(dot(n,h),0.),.16)*max(dot(n,hs[i]),0.)*.35; }
    // foil
    float fo=mk.r; vec3 rb=vec3(0); vec3 hk=normalize(hs[0]+V);
    if(uFin==1||uFin==2||uFin==5||uFin==6||uFin==7){
      vec2 c0=uv-vec2(.5,.40); c0.y*=-1.4; float rr=length(c0)+1e-4; vec2 rd=c0/rr;
      vec2 cell=uv*vec2(13.,18.2); vec2 ci=floor(cell); float best=9.; vec2 id=vec2(0); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 k=ci+vec2(x,y); vec2 r=hash2(k); float d=length(k+r-cell); if(d<best){best=d;id=k;} } float an=hash(id+3.3)*PI; vec2 ct=vec2(cos(an),sin(an));
      for(int i=0;i<3;i++){ vec2 h=(hs[i]+V).xy+n.xy*.9;
        if(uFin==1) rb+=uLc[i]*(grating(h,rd,2300.,9.)*1.2+grating(h,ct,1700.,5.)*.36);
        else if(uFin==2) rb+=uLc[i]*grating(h,normalize(vec2(.35,1.)),2100.,3.)*.55;
        else if(uFin==6) rb+=uLc[i]*(grating(h,rd,2500.,7.)*1.0+grating(h,normalize(vec2(.35,1.)),2100.,3.)*.45);
        else if(uFin==5) rb+=uLc[i]*grating(h,ct,1900.,5.)*.22;
        else rb+=uLc[i]*grating(h,ct,1600.,4.)*.16; }
      // foil lies under translucent ink: it shows through the lights of the picture and is held back by the darks, and off the face
      float keep=mix(.50,mix(1.1,.38,dep),pic); float am=uFin==1?1.10:uFin==6?1.05:.9; c*=1.-.30*fo*keep*(am-.55); c+=rb*fo*keep*am*(.14+.95*al+.26*sqrt(max(lum,0.)));
      float gl1=glints(uv*vec2(1.,1.4),hk,64.,900.,.95)+glints(uv*vec2(1.,1.4)+3.1,normalize(hs[1]+V),92.,900.,.95)+glints(uv*vec2(1.,1.4)+9.7,normalize(hs[2]+V),92.,900.,.95);
      vec3 gc=.6+.4*cos(6.28*(hash(floor(uv*64.))+vec3(0.,.33,.67))); c+=gl1*fo*gc*(uFin==1?5.:uFin==6?6.:uFin==7?5.:2.5)*mix(1.,.55,pic*dep); }
    if(uFin==4){ float tube=mk.b; c=mix(c,al*3.2+.02,tube); c+=pic*vec3(.02,.0,.05); }
    if(uFin==7){
      vec3 iceC=vec3(.52,.78,1.); float txt=mix(.03,1.,smoothstep(.0,.8,textureLod(tMask,uv,2.).r)); ice*=txt; fr*=txt; float thick=clamp(ice*.80+fr*.70,0.,1.); vec3 Ri=uR*reflect(-V,n); c=mix(c,c*vec3(.72,.92,1.12)+iceC*.05,.55); c=mix(c,iceC*(.24+.26*fbm(uv*30.))+al*.20,thick*.66);
      c+=env(Ri,.05)*fresnel(vec3(.05),dot(n,V))*1.5; for(int i=0;i<3;i++){ vec3 h=normalize(hs[i]+V); c+=uLc[i]*min(ggx(max(dot(n,h),0.),.13),4.)*mix(.012,.07,thick); }
      c+=vec3(.75,.92,1.)*fr*.26; float cr=abs(noise(uv*vec2(5.,7.)+3.)-.5); c+=vec3(.6,.85,1.)*smoothstep(.012,.0,cr)*.16*ice; }
    // clear coat over everything
    vec3 nc=normalize(mix(F,n,(uFin==0||uFin==1)?.35:.55)); vec3 Rc=uR*reflect(-V,nc); float cr2=uFin==0?.34:.07; c+=env(Rc,cr2)*fresnel(vec3(uFin==0?.030:.045),dot(nc,V))*(uFin==7?.6:1.); float sp=uFin==0?.20:.075; vec3 h0=normalize(hs[0]+V); c+=uLc[0]*ggx(max(dot(nc,h0),0.),sp)*(uFin==0?.020:.012);
    o=fin(c); }`;
  const QV = `#version 300 es
  out vec2 u; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); u=p; gl_Position=vec4(p*2.-1.,0.,1.); }`;
  const BG = `#version 300 es
  precision highp float; in vec2 u; out vec4 o; uniform vec2 uRes; uniform vec3 uTier; uniform float uTime,uCard,uGather,uSplit,uRing,uRain; uniform vec2 uAt;
  float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  void main(){ vec2 p=(u*2.-1.)*vec2(uRes.x/uRes.y,1.); p-=uAt; float r=length(p/vec2(1.,1.25)); vec3 c=mix(vec3(.020,.012,.042),vec3(.004,.004,.011),smoothstep(.0,1.6,r)); c+=uTier*.10*exp(-r*r*2.6/(uCard*uCard+.1));
    float a=atan(p.x,p.y); float ray=pow(.5+.5*sin(a*9.+uTime*.10),6.)*.6+pow(.5+.5*sin(a*14.-uTime*.07+1.),8.)*.5; c+=uTier*ray*.045*exp(-r*1.3);
    vec2 f=(p-vec2(0.,-uCard*1.26))/vec2(uCard*.95,.07); c+=uTier*.13*exp(-dot(f,f));
    for(int k=0;k<3;k++){ float s=5.+float(k)*4.; vec2 q=p*s+vec2(sin(uTime*.05+float(k))*.7,-uTime*(.10+.05*float(k))); vec2 i=floor(q); float h=hash(i+float(k)*17.); if(h>.80){ vec2 w=fract(q)-(.25+.5*vec2(hash(i+2.),hash(i+5.))); float tw=.5+.5*sin(uTime*(.7+h)+h*40.); c+=mix(uTier,vec3(1.),.4)*smoothstep(.09,.0,length(w))*tw*.10; } }
    if(uGather>0.){ float g=uGather; float rr=length(p); float sp=pow(.5+.5*sin(a*26.+hash(vec2(floor(a*8.),1.))*6.),14.); float wave=smoothstep(.18,.0,abs(fract(rr*1.1+uTime*1.9)-.5)-.10); c+=uTier*(sp*wave*exp(-rr*1.3)*.9*g+exp(-rr*rr*(60.-46.*g))*(1.+3.*g)+exp(-rr*3.2)*.22*g); c+=vec3(1.)*exp(-rr*rr*(420.-300.*g))*3.*g; }
    if(uRing>0.){ float rr=length(p); float w=.02+uRing*.10; float d=(rr-uRing*2.6)/w; c+=mix(uTier,vec3(1.),.35)*exp(-d*d)*2.2*(1.-uRing)*(1.-uRing); }
    if(uSplit>0.){ float jy=p.y*3.1+7.; float j=0.; float am=.17; for(int k=0;k<4;k++){ float i0=floor(jy),f0=fract(jy); j+=am*(mix(hash(vec2(i0,3.7)),hash(vec2(i0+1.,3.7)),f0)-.5); jy*=2.3; am*=.46; } float x=abs(p.x-uAt.x*0.+j*(1.-smoothstep(.2,.8,uSplit))); float w=.003+uSplit*uSplit*.40; float len=smoothstep(2.4*min(uSplit*3.,1.)+.1,2.4*min(uSplit*3.,1.)-.5,abs(p.y)); vec3 hue=.48+.52*cos(6.28*(p.x/(w*2.6+.02)*.42+vec3(.0,.33,.67))+p.y*.7); float core=exp(-x*x/(w*w)); float beam=exp(-x/(w*2.4+.01)); float st=pow(.5+.5*sin(p.x*70.+sin(p.x*23.)*4.),3.); float fl=(.62+.38*sin(p.y*5.-uTime*5.+p.x*9.))*(.75+.55*st*uSplit); c+=(core*mix(vec3(1.),hue,.45*uSplit)*(1.9-uSplit*1.05)+beam*hue*.42*fl)*len; }
    o=vec4(c,1.); }`;
  const DOWN = `#version 300 es
  precision highp float; in vec2 u; out vec4 o; uniform sampler2D t; uniform vec2 px; uniform float uCut;
  vec3 s(vec2 d){ vec3 c=min(texture(t,u+d*px).rgb,vec3(12.)); if(uCut>0.){ float l=max(c.r,max(c.g,c.b)); c*=max(l-uCut,0.)/max(l,1e-4); } return c; }
  void main(){ o=vec4((s(vec2(0))*4.+s(vec2(-1))+s(vec2(1))+s(vec2(1,-1))+s(vec2(-1,1)))/8.,1.); }`;
  const UP = `#version 300 es
  precision highp float; in vec2 u; out vec4 o; uniform sampler2D t; uniform vec2 px;
  vec3 s(vec2 d){ return texture(t,u+d*px).rgb; } void main(){ o=vec4((s(vec2(-2,0))+s(vec2(2,0))+s(vec2(0,-2))+s(vec2(0,2))+2.*(s(vec2(-1))+s(vec2(1))+s(vec2(1,-1))+s(vec2(-1,1))))/12.,1.); }`;
  const OUT = `#version 300 es
  precision highp float; in vec2 u; out vec4 o; uniform sampler2D t,b; uniform float uB,uTime,uClear; uniform vec3 uFlash;
  void main(){ vec4 base=texture(t,u); vec3 c=base.rgb+texture(b,u).rgb*uB+uFlash*exp(-dot(u-.5,u-.5)*2.2); float pk=max(c.r,max(c.g,c.b)); float to=pk<.62?pk:.62+.38*(1.-exp(-(pk-.62)/.62)); c*=to/max(pk,1e-4); c=mix(c,vec3(to),.35*smoothstep(1.1,4.,pk)); c=pow(max(c,0.),vec3(1./2.2)); vec2 v=u-.5; c*=1.-dot(v,v)*.35*(1.-uClear); c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/200.; vec2 e=min(u,1.-u); float fade=smoothstep(0.,.10,min(e.x,e.y)); c=max(c,0.); if(uClear>.5) c*=mix(fade,1.,base.a); o=vec4(c,uClear>.5?clamp(max(base.a,max(c.r,max(c.g,c.b))),0.,1.):1.); }`;
  // sparks, embers and gathering light: every particle is worked out from its number and the time, nothing is stored
  const PV = `#version 300 es
  precision highp float; uniform float uT,uMode,uAsp,uPx,uN; uniform vec2 uAt; uniform vec3 uTier; out vec4 vC;
  float h(float n){ return fract(sin(n*127.1)*43758.5453); }
  void main(){ float i=float(gl_VertexID),a=h(i)*6.2832,s=h(i+.37),q=h(i+.71),l=h(i+.13); vec2 p; float al,sz; vec3 col=mix(uTier,vec3(1.,.95,.85),q*q*.8); if(uMode>2.5) col=.55+.45*cos(6.28*(q+vec3(0.,.33,.67)));
    if(uMode<.5){ float life=.55+l*.5,t=fract(uT/life+s); float r=(1.-t*t)*(.9+q*1.3)+.03; p=vec2(cos(a+t*1.6),sin(a+t*1.6))*r; al=smoothstep(0.,.25,t)*(1.-smoothstep(.9,1.,t)); sz=2.+3.*q; }
    else if(uMode<1.5||uMode>2.5){ float t=uT,v=(.7+s*s*3.4); float d=(1.-exp(-t*2.6))/2.6; p=vec2(cos(a),sin(a)*1.05+.25)*v*d-vec2(0.,.42*t*t*(.4+q)); al=pow(max(1.-t/(1.0+l*1.5),0.),1.4); sz=(2.+6.*q*q)*(.55+.45*sin(uT*18.*(.5+q)+i)); }
    else { float life=1.1+l*1.5,t=fract(uT/life+s); p=vec2((h(i+.9)-.5)*1.25+.10*sin(uT*2.+i),-.75+t*(1.3+q)); al=smoothstep(0.,.12,t)*(1.-t)*min(uT*2.,1.); sz=1.6+4.*q*q; }
    vC=vec4(col*2.6,al); gl_Position=vec4((p+uAt)/vec2(uAsp,1.),0.,1.); gl_PointSize=sz*uPx; }`;
  const PF = `#version 300 es
  precision highp float; in vec4 vC; out vec4 o; void main(){ float d=length(gl_PointCoord-.5)*2.; float k=exp(-d*d*4.)*(1.-smoothstep(.8,1.,d)); o=vec4(vC.rgb*vC.a*k,0.); }`;
  const prog = (v, f) => { const p = gl.createProgram(); for (const [ty, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const sh = gl.createShader(ty); gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error('shader: ' + gl.getShaderInfoLog(sh)); gl.attachShader(p, sh); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link: ' + gl.getProgramInfoLog(p)); const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i), nm = a.name.replace('[0]', ''); u[nm] = gl.getUniformLocation(p, a.name); } return { p, u }; };
  const P = { card: prog(VS, FS), bg: prog(QV, BG), down: prog(QV, DOWN), up: prog(QV, UP), out: prog(QV, OUT), dots: prog(PV, PF) };

  // ---------- the mesh: a rounded card with real thickness ----------
  const T2 = 0.011, ring = []; { const r = 0.06, n = 10; for (const [cx, cy, a0] of [[0.5 - r, 0.7 - r, 0], [-0.5 + r, 0.7 - r, 90], [-0.5 + r, -0.7 + r, 180], [0.5 - r, -0.7 + r, 270]]) for (let i = 0; i <= n; i++) { const a = (a0 + (90 * i) / n) * Math.PI / 180; ring.push([cx + r * Math.cos(a), cy + r * Math.sin(a), Math.cos(a), Math.sin(a)]); } }
  const vd = [], parts = [], K = ring.length; const tri = (...v) => v.forEach((x) => vd.push(...x));
  for (const z of [1, -1]) { const s = vd.length / 6; for (let i = 0; i < K; i++) { const a = ring[i], b = ring[(i + 1) % K], q = [a, b]; if (z < 0) q.reverse(); tri([0, 0, z * T2, 0, 0, z], [q[0][0], q[0][1], z * T2, 0, 0, z], [q[1][0], q[1][1], z * T2, 0, 0, z]); } parts.push([s, vd.length / 6 - s]); }
  { const s = vd.length / 6; for (let i = 0; i < K; i++) { const a = ring[i], b = ring[(i + 1) % K], v = (q, z) => [q[0], q[1], z * T2, q[2], q[3], 0]; tri(v(a, 1), v(a, -1), v(b, 1), v(b, 1), v(a, -1), v(b, -1)); } parts.push([s, vd.length / 6 - s]); }
  const vao = gl.createVertexArray(), vb = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vd), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
  const qao = gl.createVertexArray();

  // ---------- printing the card ----------
  const tex = {}, upload = (k, src, pre = false) => { const t = (tex[k] ||= gl.createTexture()); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, pre); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8); };
  const mkc = (w = W, h = H) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  const image = (u, cors) => new Promise((ok, no) => { const i = new Image(); if (cors) i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => no(new Error('image ' + u)); i.src = u; });
  const DISP = '"Dela Gothic One"', BODY = '"Zen Kaku Gothic New"', BRUSH = '"Yuji Syuku"';
  const WINF = [63, 63, 937, 1100], WINA = [22, 22, 978, 1378];
  function fit(g, txt, max, size, font) { let s = size; do { g.font = font.replace('$', s); if (g.measureText(txt).width <= max) break; s -= 2; } while (s > 20); return s; }
  function vertical(g, txt, x, y, s, draw) { [...txt].forEach((ch, i) => { g.save(); g.translate(x, y + i * s * 1.03 + s / 2); if (/[ー－〜~\-・=＝]/.test(ch)) g.rotate(Math.PI / 2); draw(ch); g.restore(); }); }
  function print(c, fin) {
    const full = fin === 'fa' || fin === 'fas', win = full ? WINA : WINF, tc = TH[c.t], signed = fin === 'sig' || fin === 'fas';
    const [bc, b] = mkc(), [mc, m] = mkc(); m.fillStyle = '#000'; m.fillRect(0, 0, W, H);
    // paper
    const pal = fin === 'noir' ? { bg: ['#17130a', '#0a0906', '#1b160b'], ink: '#f3d27a', sub: '#a8915a', rank: '#ffd84d', rim: '#d4af37', edge: '#000', line: '#d4af37' }
      : fin === 'neon' ? { bg: ['#0a0824', '#05041a', '#0a0824'], ink: '#ffffff', sub: '#8fe9ff', rank: '#ff2e88', rim: '#ff2e88', edge: '#000', line: '#22e4ff' }
      : fin === 'fr' ? { bg: ['#b9d9f4', '#7fb0de', '#a9cff0'], ink: '#071a36', sub: '#0f2f58', rank: '#0b3a80', rim: '#e9f7ff', edge: '#0b1c36', line: '#dff2ff' }
      : c.t === 5 ? { bg: ['#1b1420', '#120d16', '#1b1420'], ink: '#fff', sub: '#c9a3b5', rank: tc, rim: tc, edge: '#0a0810', line: '#000' }
      : c.t === 4 ? { bg: ['#fff3c4', '#f0c65c', '#fff0b8'], ink: '#17131f', sub: '#6d5a2a', rank: '#8a5a00', rim: tc, edge: '#17131f', line: '#17131f' }
      : c.t === 6 ? { bg: ['#fffdf2', '#fff3c0', '#fffdf2'], ink: '#17131f', sub: '#6a6478', rank: '#9a7400', rim: tc, edge: '#17131f', line: '#17131f' }
      : { bg: ['#f6f1e4', '#ece6d6', '#f6f1e4'], ink: '#17131f', sub: '#6a6478', rank: tc, rim: tc, edge: '#17131f', line: '#17131f' };
    if (signed) pal.rim = '#e8b94a';
    if (full) { pal.ink = '#fff'; pal.sub = '#d4cdee'; pal.rank = tc; }
    const gr = b.createLinearGradient(0, 0, W, H); gr.addColorStop(0, pal.bg[0]); gr.addColorStop(0.5, pal.bg[1]); gr.addColorStop(1, pal.bg[2]); b.fillStyle = gr; b.fillRect(0, 0, W, H);
    b.fillStyle = 'rgba(0,0,0,.06)'; if (!full) for (let y = 6; y < H; y += 12) for (let x = 6 + ((y / 12) % 2) * 6; x < W; x += 12) b.fillRect(x, y, 3, 3);
    // rim
    const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); };
    b.lineWidth = 26; b.strokeStyle = pal.edge; rr(b, 0, 0, W, H, 60); b.stroke(); b.lineWidth = 13; b.strokeStyle = pal.rim; rr(b, 19, 19, W - 38, H - 38, 44); b.stroke();
    if (fin === 'neon') { b.lineWidth = 7; b.strokeStyle = '#22e4ff'; rr(b, 34, 34, W - 68, H - 68, 32); b.stroke(); }
    // the window onto the picture
    b.globalCompositeOperation = 'destination-out'; b.fillStyle = '#000'; rr(b, win[0], win[1], win[2] - win[0], win[3] - win[1], full ? 38 : 20); b.fill(); b.globalCompositeOperation = 'source-over';
    if (full) { const g2 = b.createLinearGradient(0, 960, 0, 1378); g2.addColorStop(0, 'rgba(5,4,12,0)'); g2.addColorStop(0.55, 'rgba(5,4,12,.72)'); g2.addColorStop(1, 'rgba(5,4,12,.94)'); b.fillStyle = g2; rr(b, 22, 900, 956, 478, [0, 0, 38, 38]); b.fill(); }
    else { b.lineWidth = 12; b.strokeStyle = pal.line; rr(b, win[0], win[1], win[2] - win[0], win[3] - win[1], 20); b.stroke(); }
    // mask: red = foil, green = height, blue = metal
    m.fillStyle = '#f00'; m.fillRect(0, 0, W, H); m.lineWidth = 26; m.strokeStyle = '#000'; rr(m, 0, 0, W, H, 60); m.stroke(); m.globalCompositeOperation = 'lighter';
    const rimMetal = fin !== 'n' || c.t >= 4; m.lineWidth = 13; m.strokeStyle = rimMetal ? 'rgb(0,150,255)' : 'rgb(0,60,0)'; rr(m, 19, 19, W - 38, H - 38, 44); m.stroke();
    if (fin === 'neon') { m.lineWidth = 7; rr(m, 34, 34, W - 68, H - 68, 32); m.stroke(); }
    if (!full) { m.lineWidth = 14; m.strokeStyle = fin === 'noir' || fin === 'neon' ? 'rgb(0,150,255)' : 'rgb(0,150,0)'; rr(m, win[0], win[1], win[2] - win[0], win[3] - win[1], 20); m.stroke(); }
    if (!full && ((c.t === 4 && fin !== 'fr' && fin !== 'neon' && fin !== 'noir') || fin === 'sig')) { m.fillStyle = 'rgb(0,0,150)'; m.beginPath(); m.rect(26, 26, W - 52, H - 52); m.rect(win[2] + 6, win[1] - 6, -(win[2] - win[0] + 12), win[3] - win[1] + 12); m.fill('evenodd'); }
    const both = (f, col, mask, hard = true) => { b.fillStyle = b.strokeStyle = col; f(b); if (hard) { m.globalCompositeOperation = 'multiply'; m.fillStyle = m.strokeStyle = '#000'; f(m); } m.globalCompositeOperation = 'lighter'; m.fillStyle = m.strokeStyle = mask; f(m); };
    // text
    const name = c.name, goldInk = fin === 'noir'; b.textBaseline = m.textBaseline = 'alphabetic';
    const rk = `#${c.rank}`; for (const g of [b, m]) g.textAlign = 'right'; both((g) => { g.font = `400 62px ${DISP}`; g.fillText(rk, 912, 1205); }, pal.rank, goldInk ? 'rgb(0,140,255)' : 'rgb(0,110,0)');
    b.font = `400 62px ${DISP}`; const nmax = 816 - b.measureText(rk).width - 30; for (const g of [b, m]) g.textAlign = 'left';
    const two = (() => { b.font = `900 88px ${BODY}`; if (b.measureText(name).width * 0.6 <= nmax) return null; const w = name.split(' '); let k = 1, best = 1e9; for (let i = 1; i < w.length; i++) { const m2 = Math.max(b.measureText(w.slice(0, i).join(' ')).width, b.measureText(w.slice(i).join(' ')).width); if (m2 < best) { best = m2; k = i; } } return w.length > 1 ? [w.slice(0, k).join(' '), w.slice(k).join(' ')] : null; })();
    both((g) => { if (two) { const l = two[0].length > two[1].length ? two[0] : two[1]; g.font = `900 88px ${BODY}`; const l2 = g.measureText(two[0]).width > g.measureText(two[1]).width ? two[0] : two[1]; fit(g, l2 || l, nmax, 54, `900 $px ${BODY}`); g.fillText(two[0], 92, 1172); g.fillText(two[1], 92, 1230); } else { fit(g, name, nmax, 88, `900 $px ${BODY}`); g.fillText(name, 92, 1212); } }, pal.ink, goldInk ? 'rgb(0,140,255)' : 'rgb(0,120,0)');
    both((g) => { const s = (c.series || '').toUpperCase(); fit(g, s, 816, 50, `700 $px ${BODY}`); g.fillText(s, 94, 1292); }, pal.sub, 'rgb(0,50,0)');
    // tier seal
    const sx = 122, sy = 122; both((g) => { g.beginPath(); g.arc(sx, sy, 92, 0, 7); g.fill(); }, fin === 'noir' ? '#0a0906' : '#fff', 'rgb(0,90,0)'); both((g) => { g.beginPath(); g.arc(sx, sy, 84, 0, 7); g.fill(); }, '#17131f', 'rgb(0,110,0)');
    const div = b.createConicGradient && c.t === 6 && fin !== 'noir' ? b.createConicGradient(0, sx, sy) : null; if (div) ['#ff2e88', '#ffb02e', '#ffe14d', '#3ee08f', '#22e4ff', '#8a6bff', '#ff2e88'].forEach((x, i) => div.addColorStop(i / 6, x));
    both((g) => { g.beginPath(); g.arc(sx, sy, 73, 0, 7); g.fill(); }, fin === 'noir' ? '#c79a2c' : div || tc, 'rgb(0,150,200)');
    both((g) => { g.save(); g.translate(sx, sy); g.rotate(-0.2); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `400 ${TK[c.t].length > 1 ? 60 : 84}px ${DISP}`; g.fillText(TK[c.t], 0, 4); g.restore(); }, fin === 'noir' ? '#17120a' : '#fff', 'rgb(0,220,0)');
    // name in Japanese down the side
    const short = (t, n) => { if ([...t].length <= n) return t; const w = t.split(/[・＝= ]/); let o = w[0]; for (let i = 1; i < w.length && [...o].length + [...w[i]].length + 1 <= n; i++) o += '・' + w[i]; return [...o].slice(0, n).join(''); };
    if (c.native) { const nat = short(c.native, 14), s = Math.min(74, 780 / [...nat].length); for (const [pass, col, mk] of [[1, '#17131f', 'rgb(0,60,0)'], [0, '#fff', 'rgb(0,150,0)']]) both((g) => { g.font = `400 ${s}px ${DISP}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 15; vertical(g, nat, 905, 52, s, (ch) => (pass ? g.strokeText(ch, 0, 0) : g.fillText(ch, 0, 0))); }, col, mk); }
    if (LABEL[fin]) { b.font = `400 40px ${DISP}`; const lw = b.measureText(LABEL[fin]).width + 56; const pg = b.createLinearGradient(500 - lw / 2, 0, 500 + lw / 2, 0); (fin === 'h' || fin === 'fas' ? ['#ff5aa5', '#ffe14d', '#5effa8', '#22e4ff', '#b68bff'] : signed ? ['#c9962f', '#ffe9a8', '#c9962f'] : fin === 'fr' ? ['#a9d6ff', '#fff', '#a9d6ff'] : fin === 'noir' ? ['#0a0906', '#0a0906'] : fin === 'neon' ? ['#0a0824', '#0a0824'] : ['#fff', '#fff']).forEach((x, i, a) => pg.addColorStop(i / (a.length - 1), x));
      both((g) => { rr(g, 500 - lw / 2, 34, lw, 62, 31); g.fill(); }, pg, signed || fin === 'h' || fin === 'fas' ? 'rgb(0,130,170)' : 'rgb(0,110,0)'); for (const g of [b, m]) { g.textAlign = 'center'; g.textBaseline = 'middle'; } both((g) => { g.font = `400 40px ${DISP}`; g.fillText(LABEL[fin], 500, 66); }, fin === 'noir' ? '#f3d27a' : fin === 'neon' ? '#22e4ff' : '#14101c', 'rgb(0,60,0)'); }
    if (c.lv >= 2) { const t5 = '★'.repeat(c.lv), lw = c.lv * 50 + 56; both((g) => { rr(g, 500 - lw / 2, 1318, lw, 64, 32); g.fill(); }, '#14101c', 'rgb(0,120,0)'); for (const g of [b, m]) { g.textAlign = 'center'; g.textBaseline = 'middle'; } let sg = '#ffe14d'; if (c.lv >= 5) { sg = b.createLinearGradient(500 - lw / 2, 0, 500 + lw / 2, 0); ['#ff5aa5', '#ffe14d', '#5effa8', '#22e4ff', '#b68bff'].forEach((x, i) => sg.addColorStop(i / 4, x)); } both((g) => { g.font = `900 50px ${BODY}`; g.fillText(t5, 500, 1351); }, sg, 'rgb(0,200,170)'); }
    if (signed) { // brush signature in raised gold, and a red seal
      const s = short(c.native || c.name, 11), n = [...s].length, size = Math.min(190, 960 / n), y = full ? 1010 : 985;
      const w = (g) => { g.save(); g.translate(500, y); g.rotate(-0.16); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `400 ${size}px ${BRUSH}, ${BODY}`; g.lineJoin = 'round'; g.lineWidth = 5; g.fillText(s, 0, 0); g.strokeText(s, 0, 0); g.restore(); };
      b.save(); b.shadowColor = 'rgba(0,0,0,.95)'; b.shadowBlur = 16; b.shadowOffsetY = 5; b.fillStyle = b.strokeStyle = '#ffcf5e'; w(b); w(b); b.restore(); both(w, '#ffcb52', 'rgb(0,255,255)');
      const q = (g, k) => { g.save(); g.translate(850, full ? 800 : 800); g.rotate(0.14); k(g); g.restore(); };
      both((g) => q(g, () => { rr(g, -64, -64, 128, 128, 18); g.fill(); }), '#e8c35a', 'rgb(0,150,255)'); both((g) => q(g, () => { rr(g, -55, -55, 110, 110, 13); g.fill(); }), '#c8102e', 'rgb(0,190,0)'); both((g) => q(g, () => { g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `400 76px ${DISP}`; g.fillText('印', 0, 3); }), '#fff', 'rgb(0,250,0)');
    }
    return { base: bc, mask: mc, win: [win[0] / W, win[1] / H, win[2] / W, win[3] / H], full };
  }
  function printArt(img, win, full) { // the source is small, so it is enlarged in steps and lightly sharpened
    const w = 860, h = Math.round((w * (win[3] - win[1]) * H) / ((win[2] - win[0]) * W)), k = Math.max(w / img.width, h / img.height), dw = img.width * k, dh = img.height * k, x = (w - dw) / 2, y = (h - dh) * (full ? 0.12 : 0.18);
    const [s1, a1] = mkc(img.width * 2, img.height * 2); a1.imageSmoothingQuality = 'high'; a1.drawImage(img, 0, 0, s1.width, s1.height);
    const [c, g] = mkc(w, h); g.imageSmoothingQuality = 'high'; g.drawImage(s1, x, y, dw, dh);
    try { const d = g.getImageData(0, 0, w, h), o = d.data, p = new Uint8ClampedArray(o), r = 3; for (let yy = r; yy < h - r; yy++) for (let xx = r; xx < w - r; xx++) { const i = (yy * w + xx) * 4; for (let q = 0; q < 3; q++) { const v = p[i + q], m = (p[i + q - r * 4] + p[i + q + r * 4] + p[i + q - r * w * 4] + p[i + q + r * w * 4]) / 4; o[i + q] = v + (v - m) * 0.9; } } g.putImageData(d, 0, 0); } catch { /* the plain enlargement is fine */ }
    return c;
  }
  const fonts = (s) => Promise.all([document.fonts.load(`400 40px ${DISP}`, s), document.fonts.load(`900 40px ${BODY}`, s), document.fonts.load(`700 40px ${BODY}`, s), document.fonts.load(`400 40px ${BRUSH}`, s)]).catch(() => {});
  let lines = null, skin = '';
  const ready = (async () => {
    await fonts('召喚ABCabc0123456789#印並良稀極伝説神話');
    const [bk, fr] = await Promise.all([image(opt.back), image(opt.frost)]); lines = bk; setBack(opt.skin || 'neon');
    const [f, z] = mkc(750, 1050); z.fillStyle = '#000'; z.fillRect(0, 0, 750, 1050); z.drawImage(fr, 0, 0, 750, 1050); upload('frost', f);
  })();
  function setBack(k) {
    if (skin === k || !lines) return; skin = k;
    const B = { neon: { l: ['#ff7ab8', '#ff4fa0', '#c08bff', '#4fe6ff'], bg: ['#3a1656', '#130a2a', '#0a0718'], g: 'rgba(160,36,120,.9)', t: '#fff' }, ink: { l: ['#17131f', '#17131f'], bg: ['#f6f0e2', '#eee6d4', '#e2d9c4'], t: '#c8102e' }, sakura: { l: ['#fff', '#fff'], bg: ['#ff9cc6', '#e06a9c', '#a83468'], t: '#fff' }, gold: { l: ['#5a3c08', '#7a5410'], bg: ['#ffe9a6', '#d9a838', '#8a6018'], t: '#4a3208' }, void: { l: ['#d9ccff', '#8a6cff'], bg: ['#2a1660', '#0d0820', '#05040c'], g: 'rgba(90,60,220,.5)', t: '#fff', stars: 1 }, prism: { l: ['#fff', '#fff'], bg: null, t: '#fff' } }[k] || {}; if (!B.l) return;
    const [lc, l] = mkc(); l.drawImage(lines, 0, 0, W, H); l.globalCompositeOperation = 'source-in'; let g = l.createLinearGradient(0, 0, W, H); B.l.forEach((c, i, a) => g.addColorStop(i / (a.length - 1), c)); l.fillStyle = g; l.fillRect(0, 0, W, H);
    const [c, x] = mkc(); if (B.bg) { g = x.createRadialGradient(500, 700, 0, 500, 700, 860); g.addColorStop(0, B.bg[0]); g.addColorStop(0.65, B.bg[1]); g.addColorStop(1, B.bg[2]); } else { g = x.createConicGradient ? x.createConicGradient(0, 500, 700) : x.createLinearGradient(0, 0, W, H); ['#ff2e88', '#ffe14d', '#3dff9a', '#22e4ff', '#8a6cff', '#ff2e88'].forEach((q, i) => g.addColorStop(i / 5, q)); } x.fillStyle = g; x.fillRect(0, 0, W, H);
    if (B.g) { g = x.createRadialGradient(500, 700, 0, 500, 700, 420); g.addColorStop(0, B.g); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H); } if (B.stars) for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(255,255,255,${0.2 + ((i * 37) % 80) / 100})`; x.fillRect((i * 379) % W, (i * 683) % H, 1 + (i % 3), 1 + (i % 3)); } x.drawImage(lc, 0, 0);
    const [m, y] = mkc(); y.fillStyle = '#000'; y.fillRect(0, 0, W, H); y.drawImage(lines, 0, 0, W, H);
    for (const [q, col] of [[x, B.t], [y, '#fff']]) { q.fillStyle = col; q.font = `400 116px ${DISP}`; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('召', 500, 642); q.fillText('喚', 500, 762); }
    upload('back', c); upload('backM', m);
  }
  let cur = null, job = 0; const arts = new Map();
  const load = (u) => { let p = arts.get(u); if (!p) { p = image(u + '?3d', true); /* its own address: a copy cached by a plain <img> carries no permission for WebGL and would be refused */ arts.set(u, p); p.catch(() => arts.delete(u)); if (arts.size > 16) arts.delete(arts.keys().next().value); } return p; };
  const keyOf = (c, fin) => `${c.id}|${fin}|${c.lv || 0}|${c.name}`;
  async function show(c, fin, quiet) {
    const my = ++job, key = keyOf(c, fin); if (cur?.key === key) return true;
    const [img] = await Promise.all([load(c.img), ready, fonts(`${c.name}${c.native || ''}${c.series || ''}#0123456789★`)]);
    if (my !== job || lost) return false; const p = print(c, fin); upload('base', p.base, true); upload('mask', p.mask); upload('art', printArt(img, p.win, p.full)); cur = { c, fin, key, win: p.win, tier: lin(fin === 'fr' ? '#9fd4ff' : fin === 'noir' || fin === 'sig' ? '#e8b94a' : TH[c.t]) }; if (!quiet) pop = 1; return true;
  }

  // ---------- targets ----------
  let lost = false; canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; stop(); opt.onLost?.(); });
  let RW = 0, RH = 0, scale = 1, bloom = true, msaa = null, res = null, chain = [];
  const mkt = (w, h) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); if (HDR) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h }; };
  const drop = (o) => { if (!o) return; if (o.t) gl.deleteTexture(o.t); if (o.r) gl.deleteRenderbuffer(o.r); if (o.d) gl.deleteRenderbuffer(o.d); gl.deleteFramebuffer(o.f); };
  function size() {
    const d = opt.res ? opt.res / Math.max(1, canvas.clientWidth) : Math.min(2, devicePixelRatio || 1) * scale, w = Math.max(2, Math.round(canvas.clientWidth * d)), h = Math.max(2, Math.round(canvas.clientHeight * d)); if (w === RW && h === RH) return;
    RW = canvas.width = w; RH = canvas.height = h; drop(msaa); drop(res); chain.forEach(drop); chain = [];
    const f = gl.createFramebuffer(), r = gl.createRenderbuffer(), dp = gl.createRenderbuffer(), n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, HDR ? gl.RGBA16F : gl.RGBA8, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, r); gl.bindRenderbuffer(gl.RENDERBUFFER, dp); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, dp); msaa = { f, r, d: dp };
    res = mkt(w, h); for (let i = 1, cw = w >> 1, ch = h >> 1; i <= 5 && cw > 8 && ch > 8; i++, cw >>= 1, ch >>= 1) chain.push(mkt(cw, ch));
  }

  // ---------- motion ----------
  const st = { yaw: 0, pitch: 0, vy: 0, vp: 0, base: 0, hx: 0, hy: 0, gx: 0, gy: 0, sx: 0, sy: 0, drag: null, zoom: 1 }; let pop = 0, light = [0, 0];
  // ---------- entrances: each rarity arrives in its own way. All times are in seconds from enter() ----------
  const REST = { yaw: 0, pitch: 0, x: 0, y: 0, z: 0, sx: 0, sy: 0, hide: false, burn: 1, burnC: [0, 0, 0], gather: 0, split: 0, ring: 0, flash: 0, dots: [] }, HIT = { spin: 0.55, slam: 1.12, burn: 1.95, split: 2.35 }, END = { spin: 1.5, slam: 3.2, burn: 4.2, split: 4.8 };
  let act = null; const cl = (x) => Math.max(0, Math.min(1, x)), out3 = (x) => 1 - (1 - cl(x)) ** 3, io = (x) => { x = cl(x); return x * x * (3 - 2 * x); };
  function enter(t, fin) { const k = t >= 6 ? 'split' : t === 5 ? 'burn' : t === 4 ? 'slam' : fin === 'fr' ? 'burn' : 'spin'; act = { k, t0: 0, beats: {}, ice: fin === 'fr' }; st.yaw = st.pitch = st.vy = st.vp = st.base = 0; st.zoom = 1; pop = 0; return HIT[k]; }
  const skipTo = () => { if (act) { act.t0 = performance.now() - HIT[act.k] * 1000; } };
  function entrance(now) {
    if (!act) return REST; act.t0 ||= now; const s = (now - act.t0) / 1000, k = act.k, hit = HIT[k], a = s - hit, E = { ...REST, dots: [] }, beat = (n) => { if (!act.beats[n]) { act.beats[n] = 1; opt.onBeat?.(n); } };
    if (s > END[k]) { beat('hit'); act = null; return REST; }
    const after = (pw, num, mode = 1) => { if (a < 0) return; beat('hit'); E.flash = pw * 1.7 * Math.exp(-a * 13); E.ring = cl(a / 0.75) * (a < 0.75); E.dots.push([mode, a, num]); const q = pw * 0.03 * Math.exp(-a * 6.5); E.sx = Math.sin(a * 61) * q; E.sy = Math.cos(a * 53) * q; };
    if (k === 'spin') { const e = out3(s / 0.95); E.z = -5 * (1 - e); E.yaw = -Math.PI * 4 * (1 - e); E.pitch = 0.5 * (1 - e); after(0.35, 130); }
    if (k === 'slam') { // Legendary: light gathers, then the card drops onto the screen from above
      E.gather = s < 0.78 ? io(s / 0.7) : Math.max(0, 1 - (s - 0.78) / 0.12); if (s < 0.8) E.dots.push([0, s, 260]); E.hide = s < 0.72; const f = cl((s - 0.72) / 0.40), g = 1 - f * f * f; E.z = 0.62 * g; E.y = 0.9 * g; E.pitch = -0.9 * g; E.yaw = 0.35 * g; if (a > 0) { E.z = -0.10 * Math.sin(Math.min(a * 9, Math.PI)) * Math.exp(-a * 3); E.pitch = 0.16 * Math.sin(a * 11) * Math.exp(-a * 4.5); } after(1, 420); }
    if (k === 'burn') { // Mythic: the card burns into being. Frost cards use it too, in ice
      E.gather = act.ice ? 0 : s < 0.55 ? io(s / 0.5) * 0.75 : Math.max(0, 0.75 - (s - 0.55) * 2.2); if (s < 0.6 && !act.ice) E.dots.push([0, s, 160]); E.hide = s < 0.35; E.burn = cl((s - 0.35) / 1.55); E.burnC = act.ice ? [0.35, 0.8, 1.3] : [1.5, 0.34, 0.06]; E.yaw = -0.95 * (1 - io(s / 2.1)); E.z = -0.12 * (1 - io(s / 2)); if (!act.ice || s < 2.6) E.dots.push([2, s, act.ice ? 90 : 240]); after(act.ice ? 0.35 : 0.75, act.ice ? 160 : 320); }
    if (k === 'split') { // Divine: the dark cracks open and the card comes down through the light
      if (s > 0.95) beat('open'); const c1 = io(s / 0.95) * 0.30, op = io((s - 0.95) / 0.5) * 0.70; E.split = (c1 + op) * (1 - io((s - 2.5) / 1.6)); E.hide = s < 1.0; const e = io((s - 1.0) / 1.3); E.y = 1.25 * (1 - e); E.yaw = -Math.PI * 2 * (1 - out3((s - 1.0) / 1.45)); E.z = -0.35 * (1 - e); if (s > 0.95 && s < hit) { E.flash = 1.9 * Math.exp(-(s - 0.95) * 9); E.sx = Math.sin(s * 57) * 0.012 * Math.exp(-(s - 0.95) * 4); } after(0.9, 520, 3); }
    return E;
  }
  const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
  let scene = null; // another scene (the packs, js/pack3d.js) can borrow the canvas, the lights and the glow
  const begin = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, msaa.f); gl.viewport(0, 0, RW, RH); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT); };
  function room(tier, T, cardH, atA, E) { const p = P.bg; gl.useProgram(p.p); gl.bindVertexArray(qao); gl.uniform2f(p.u.uRes, RW, RH); gl.uniform3fv(p.u.uTier, tier); gl.uniform1f(p.u.uTime, T); gl.uniform1f(p.u.uCard, cardH); gl.uniform2fv(p.u.uAt, atA); gl.uniform1f(p.u.uGather, E.gather || 0); gl.uniform1f(p.u.uSplit, E.split || 0); gl.uniform1f(p.u.uRing, E.ring || 0); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  function sparks(list, tier, asp, atA) { const p = P.dots; gl.useProgram(p.p); gl.bindVertexArray(qao); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.uniform1f(p.u.uAsp, asp); gl.uniform1f(p.u.uPx, (RH / (canvas.clientHeight || 1)) * 2.7); gl.uniform2fv(p.u.uAt, atA); gl.uniform3fv(p.u.uTier, tier); for (const [mode, t, num] of list) { gl.uniform1f(p.u.uMode, mode); gl.uniform1f(p.u.uT, t); gl.drawArrays(gl.POINTS, 0, num); } gl.disable(gl.BLEND); }
  function draw(now, dt) {
    if (lost || !(scene || cur)) return; if (opt.skin && opt.skin !== skin) setBack(opt.skin); size(); if (scene) { scene.draw(now, dt); return; } const T = now / 1000, k = 1 - Math.exp(-dt / 90);
    if (!st.drag) { st.yaw += st.vy * dt; st.pitch += st.vp * dt; const f = Math.exp(-dt / 420); st.vy *= f; st.vp *= f; if (Math.abs(st.vy) < 0.0022) { st.base = Math.round(st.yaw / Math.PI) * Math.PI; st.yaw += (st.base - st.yaw) * (1 - Math.exp(-dt / 170)); } st.pitch += (0 - st.pitch) * (1 - Math.exp(-dt / 260)); }
    st.sx += (st.gx - st.sx) * k; st.sy += (st.gy - st.sy) * k; /* phone tilt only: the mouse moves the light, never the card, unless you drag */ pop *= Math.exp(-dt / 260);
    const E = entrance(now);
    const idle = opt.still ? 0 : 1, ya = E.yaw + st.yaw + st.sx * 0.62 + Math.sin(T * 0.7) * 0.10 * idle + pop * 1.1, pi = Math.max(-1.2, Math.min(1.2, E.pitch + st.pitch + st.sy * 0.5 + Math.sin(T * 0.53 + 1) * 0.06 * idle)), ro = Math.sin(T * 0.41) * 0.012 * idle;
    const cy = Math.cos(ya), sy = Math.sin(ya), cp = Math.cos(pi), sp = Math.sin(pi), cr = Math.cos(ro), sr = Math.sin(ro);
    // R = Rx(pitch) * Ry(yaw) * Rz(roll), column-major
    const R = [cy * cr, sp * sy * cr + cp * sr, -cp * sy * cr + sp * sr, -cy * sr, -sp * sy * sr + cp * cr, cp * sy * sr + sp * cr, sy, -sp * cy, cp * cy];
    const asp = RW / RH, fov = 0.5, fl = 1 / Math.tan(fov / 2), CW = canvas.clientWidth || 1, CHt = canvas.clientHeight || 1, ar = opt.area ? opt.area() : { x: 0, y: 0, w: CW, h: CHt }, ch = Math.min(ar.h * (opt.pad || 0.9), ar.w * 0.9 * 1.4), Dz = (0.7 * fl * CHt) / Math.max(20, ch * st.zoom);
    const at = [((ar.x + ar.w / 2) / CW) * 2 - 1 + E.sx, 1 - ((ar.y + ar.h / 2) / CHt) * 2 + E.sy], C = [E.x, E.y + Math.sin(T * 0.9) * 0.012 * idle, E.z * Dz];
    const n = 0.1, fa = 30, VP = new Float32Array([fl / asp, 0, 0, 0, 0, fl, 0, 0, 0, 0, (fa + n) / (n - fa), -1, 0, 0, (2 * fa * n) / (n - fa) - Dz * ((fa + n) / (n - fa)), Dz]); VP[8] -= at[0]; VP[12] += Dz * at[0]; VP[9] -= at[1]; VP[13] += Dz * at[1]; // slide the finished picture, so the card is seen straight on wherever it sits
    const inv = (v) => { const x = v[0] - C[0], y = v[1] - C[1], z = v[2] - C[2]; return [R[0] * x + R[1] * y + R[2] * z, R[3] * x + R[4] * y + R[5] * z, R[6] * x + R[7] * y + R[8] * z]; };
    light[0] += (st.hx * 0.9 - light[0]) * k; light[1] += (-st.hy * 0.7 - light[1]) * k;
    const L = [[-0.55 + light[0] + Math.sin(T * 0.5) * 0.25 * idle, 1.25 + light[1], 2.1], [-2.1, 0.25 + Math.sin(T * 0.37) * 0.3 * idle, 1.35], [2.1, -0.35, 1.45]].map(inv), LC = [1.25, 1.18, 1.08, 1.15, 0.35, 0.75, 0.3, 0.85, 1.2];
    begin(); const cardH = 0.7 * fl / Dz, atA = [at[0] * asp, at[1]];
    if (opt.clear) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } else room(cur.tier, T, cardH, atA, E);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); const p = P.card; gl.useProgram(p.p); gl.bindVertexArray(vao);
    ['art', 'base', 'mask', 'frost', 'back', 'backM'].forEach((q, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex[q]); gl.uniform1i(p.u[['tArt', 'tBase', 'tMask', 'tFrost', 'tBack', 'tBackM'][i]], i); });
    gl.uniformMatrix4fv(p.u.uVP, false, VP); gl.uniformMatrix3fv(p.u.uR, false, R); gl.uniform3fv(p.u.uC, C); gl.uniform1i(p.u.uFin, FIN[cur.fin]); gl.uniform1f(p.u.uTime, T); gl.uniform3fv(p.u.uTier, cur.tier); gl.uniform3fv(p.u.uEye, inv([0, 0, Dz])); gl.uniform4fv(p.u.uWin, cur.win); gl.uniform3fv(p.u.uL, L.flat()); gl.uniform3fv(p.u.uLc, LC);
    gl.uniform1f(p.u.uBurn, E.burn); gl.uniform3fv(p.u.uBurnC, E.burnC); if (!E.hide) parts.forEach(([s, c], i) => { gl.uniform1i(p.u.uPart, i); gl.drawArrays(gl.TRIANGLES, s, c); }); gl.disable(gl.CULL_FACE); gl.disable(gl.DEPTH_TEST);
    if (E.dots.length) sparks(E.dots, cur.tier, asp, atA);
    post(cur.tier.map((x) => (x * 0.55 + 0.45) * E.flash), opt.clear);
  }
  function post(flash, clear) { let p;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, msaa.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, res.f); gl.blitFramebuffer(0, 0, RW, RH, 0, 0, RW, RH, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindVertexArray(qao); gl.activeTexture(gl.TEXTURE0);
    if (bloom && chain.length) {
      p = P.down; gl.useProgram(p.p); gl.uniform1i(p.u.t, 0); let src = res; chain.forEach((c, i) => { gl.bindFramebuffer(gl.FRAMEBUFFER, c.f); gl.viewport(0, 0, c.w, c.h); gl.bindTexture(gl.TEXTURE_2D, src.t); gl.uniform2f(p.u.px, 1 / src.w, 1 / src.h); gl.uniform1f(p.u.uCut, i ? 0 : HDR ? 1.0 : 0.82); gl.drawArrays(gl.TRIANGLES, 0, 3); src = c; });
      p = P.up; gl.useProgram(p.p); gl.uniform1i(p.u.t, 0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = chain.length - 1; i > 0; i--) { const s = chain[i], d = chain[i - 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, d.f); gl.viewport(0, 0, d.w, d.h); gl.bindTexture(gl.TEXTURE_2D, s.t); gl.uniform2f(p.u.px, 1 / s.w, 1 / s.h); gl.drawArrays(gl.TRIANGLES, 0, 3); } gl.disable(gl.BLEND);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, RW, RH); p = P.out; gl.useProgram(p.p); gl.uniform1i(p.u.t, 0); gl.uniform1i(p.u.b, 1); gl.uniform1f(p.u.uB, bloom && chain.length ? 0.30 : 0); gl.uniform3fv(p.u.uFlash, flash); gl.uniform1f(p.u.uClear, clear ? 1 : 0); gl.bindTexture(gl.TEXTURE_2D, res.t); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, (chain[0] || res).t); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // ---------- input ----------
  const pts = new Map(); let pinch = 0;
  canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 1) st.drag = { x: e.clientX, y: e.clientY, t: performance.now(), moved: 0 }; st.vy = st.vp = 0; });
  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect(); if (e.pointerType === 'mouse') { st.hx = ((e.clientX - r.left) / r.width - 0.5) * 2; st.hy = ((e.clientY - r.top) / r.height - 0.5) * 2; }
    if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) st.zoom = Math.max(1, Math.min(2.6, st.zoom * d / pinch)); pinch = d; return; }
    const g = st.drag; if (!g) return; const now = performance.now(), dt = Math.max(8, now - g.t), dx = e.clientX - g.x, dy = e.clientY - g.y; g.x = e.clientX; g.y = e.clientY; g.t = now; g.moved += Math.abs(dx) + Math.abs(dy); const s = 3.4 / Math.min(r.width, r.height); st.yaw += dx * s; st.pitch = Math.max(-1.15, Math.min(1.15, st.pitch + dy * s)); st.vy = st.vy * 0.5 + (dx * s / dt) * 0.5; st.vp = st.vp * 0.5 + (dy * s / dt) * 0.5;
  });
  const up = (e) => { pts.delete(e.pointerId); pinch = 0; if (!pts.size && st.drag) { if (performance.now() - st.drag.t > 80) st.vy = st.vp = 0; st.drag = null; } };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('pointerleave', () => { if (!st.drag) st.hx = st.hy = 0; });
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); st.zoom = Math.max(1, Math.min(2.6, st.zoom * Math.exp(-e.deltaY * 0.0012))); }, { passive: false });
  let g0 = null; const gyro = (e) => { if (e.beta == null) return; const land = Math.abs(screen.orientation?.angle ?? window.orientation ?? 0) === 90, b = land ? e.gamma : e.beta, g = land ? e.beta : e.gamma; g0 ||= [b, g]; g0[0] += (b - g0[0]) * 0.004; g0[1] += (g - g0[1]) * 0.004; const c = (x) => Math.max(-1.5, Math.min(1.5, x / 22)); st.gx = c(g - g0[1]); st.gy = c(b - g0[0]); };
  async function tilt(on) { removeEventListener('deviceorientation', gyro); st.gx = st.gy = 0; g0 = null; if (!on) return false; const D = window.DeviceOrientationEvent; if (!D) return false; if (D.requestPermission) { try { if ((await D.requestPermission()) !== 'granted') return false; } catch { return false; } } addEventListener('deviceorientation', gyro); return true; }

  // ---------- loop: if a device can't keep up, it drops resolution first and the glow last ----------
  let raf = 0, last = 0, fps = 60, slow = 0; const LEVELS = [[1, true], [0.8, true], [0.64, true], [0.64, false], [0.5, false]]; let lvl = 0;
  const loop = (now) => { raf = requestAnimationFrame(loop); const raw = now - (last || now); last = now; const dt = Math.min(50, raw); if (raw > 0 && raw < 400) { fps += (1000 / raw - fps) * 0.05; if ((cur || scene) && !opt.fixed) { slow = fps < 42 ? slow + raw : 0; if (slow > 1600 && lvl < LEVELS.length - 1) { [scale, bloom] = LEVELS[++lvl]; slow = 0; fps = 55; } } } draw(now, dt); opt.onFrame?.(canvas, now); };
  let wanted = false; const start = () => { wanted = true; if (!raf && !lost) { last = 0; raf = requestAnimationFrame(loop); } }, stop = () => { cancelAnimationFrame(raf); raf = 0; }, pause = () => { wanted = false; stop(); act = null; };
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : (wanted && start())));
  if (!opt.paused) start();
  const flip = () => { act = null; st.yaw = st.base; st.base += Math.PI; st.vy = 0.0085; }, reset = () => { st.base = Math.round(st.base / (Math.PI * 2)) * Math.PI * 2; st.yaw += st.base - Math.round(st.yaw / Math.PI) * Math.PI; st.vy = st.vp = 0; st.zoom = 1; }, nudge = (x, y) => { st.vy = x * 0.0016; st.vp = y * 0.0016; };
  const kit = { gl, P, prog, QV, LIB, upload, tex, mkc, load, fonts, lin, qao, vao, parts, ready, begin, room, sparks, post, mkt, HDR, TH, DISP, BODY, fl: 1 / Math.tan(0.25), get lines() { return lines; }, view: () => ({ RW, RH, CW: canvas.clientWidth || 1, CH: canvas.clientHeight || 1 }) };
  return { opt, kit, get scene() { return scene; }, set scene(x) { scene = x; }, show, load, keyOf, enter, skipTo, tilt, start, stop, pause, draw, flip, reset, nudge, state: st, get key() { return cur?.key; }, get busy() { return !!act; }, get lost() { return lost; }, get info() { return { fps, lvl, max: LEVELS.length - 1, HDR, w: RW, h: RH }; } };
};
