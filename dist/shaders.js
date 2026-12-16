export const vertex=`#version 300 es
void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}`
export const fragment=`#version 300 es
precision highp float;
out vec4 color;
uniform vec3 center,axis,prime,side,light,air,base,bounds;
uniform sampler2D imageMap,nightMap,cloudMap,ringMap;
uniform float flatness,clock,cloudOffset,falloff,windPhase,arcPhase;
uniform bool cloudsOn,auroraOn;
uniform int kind,style,cut,palette,hasMap,eclipse;
const float pi=3.14159265;
vec4 ring(float d){return textureLod(ringMap,vec2((d-1.1)*.8,.5),0.);}
void main(){
 vec2 pos=(gl_FragCoord.xy-center.xy)/center.z;
 float x=pos.x,y=pos.y,s=dot(pos,pos),R=center.z;
 bool sun=kind==1,sat=kind==2,ice=kind==3,film=style!=0;
 float t=dot(pos,axis.xy),e=1./(flatness*flatness)-1.,a=1.+e*axis.z*axis.z,b=e*t*axis.z;
 float disc=b*b-a*(s-1.+e*t*t),z=-9.,lit=dot(axis,light);
 float ambient=style==0?.013:style==2?.28:.068;
 vec3 c=vec3(0.);
 float alpha=0.;
 if(disc>=0.){
  z=(sqrt(disc)-b)/a;
  vec3 p=vec3(pos,z);
  float dp=dot(p,axis);
  vec3 normal=p+e*axis*dp;
  float nd=dot(normalize(normal),light),daylight=max(nd,0.);
  float u=.5+atan(dot(p,side),dot(p,prime))/(2.*pi),v=.5-asin(clamp(dp/flatness,-1.,1.))/pi;
  vec2 uv=vec2(u,v);
  float f=ambient+(1.-ambient)*sqrt(daylight)*1.16;
  float lod=max(0.,log2(float(textureSize(imageMap,0).x)/(6.28*R)));
  if(hasMap!=0){
   c=textureLod(imageMap,uv,lod).rgb;
   if(dot(c,vec3(1.))<.047&&kind!=4)c=vec3(.247,.239,.235);
  }else c=base+.047*sin(134.*u+sin(v*100.))*sin(96.*v+sin(145.*u))+.024*sin(624.*u)*cos(v*458.)+.027*sin(1242.*v+sin(u*985.));
  if(kind==5)c=c*vec3(.45,.33,.2)+vec3(154.,100.,25.)/255.;
  if(sun){f=1.24*(.62+.38*z);c.gb=c.gb*vec2(.84,.72)+vec2(.055,0.);}
  if(kind==4){
   float a=(v-.5)*pi;
   float wind=cloudOffset+.024*sin(windPhase+4.*a)*cos(a)+.009*sin(6.*a-windPhase*2.);
   float density=cloudsOn?.88*textureLod(cloudMap,uv+vec2(wind,0),lod).r:0.;
   c=mix(c,vec3(1.),density);
   c=c*f+textureLod(nightMap,uv,lod).rgb*clamp(-nd*6.,0.,1.)*.94*(1.-.6*density);f=1.;
   if(auroraOn&&cut==0&&nd<.04&&min(v,1.-v)<.22){
    float lon=2.*pi*u;
    float offset=min(v,1.-v)-.113-.046*cos(lon+(v<.5?1.7:-1.44))-.006*sin(5.*lon+arcPhase)-.003*sin(13.*lon-2.*arcPhase);
    float band=offset/.008;
    float k=clamp((.04-nd)*4.,0.,1.)*(.64+.18*sin(33.*lon+arcPhase*3.)+.15*sin(73.*lon-arcPhase));
    c+=k/255.*(vec3(17,215,136)*exp(-band*band)+vec3(97,11,49)*exp(-.39*(band+1.5)*(band+1.5)));
   }
  }
  if(sat){
   f*=.88+.025*sin(v*734.)+.008*sin(v*3210.);
   if(dp*lit<0.&&nd>0.){
    float d=length(p-light*dp/lit);
    if(d>1.10&&d<2.35)f*=1.-.91*ring(d).a;
   }
  }
  c*=f*(eclipse==2?.045:eclipse==1?.52:1.);
  if(film&&!sun)c+=vec3(2.,5.,10.)/255.*clamp(-nd*6.,0.,1.);
  float limb=1.-clamp(normal.z,0.,1.),sunlit=clamp((nd+.13)*4.,0.,1.);
  c+=air*(.06+.94*sunlit)*(.35+.65*sqrt(daylight))*(.045+.99*pow(limb,4.))*(.78+.22*light.z*light.z)*(film?1.:.58);
  if(kind==4)c+=vec3(97,36,6)/255.*max(0.,1.-abs(nd+.015)*9.)*(.32+.68*limb*limb);
  if(style==2&&(fract(u*24.)<4./R||fract(v*12.)<2./R))c+=vec3(.125,.204,.216);
  if(cut!=0&&x>-.08&&y>-.18){
   float d=sqrt(s);int l=d<bounds.x?0:d<bounds.y?1:d<bounds.z?2:3;
   vec4 lo=vec4(0.,bounds),hi=vec4(bounds,1.);
   float k=(d-lo[l])/(hi[l]-lo[l]);
   vec3 pal[4]=vec3[4](vec3(255,224,126),vec3(255,148,32),vec3(198,68,24),vec3(114,67,54));
   if(palette==1)pal=vec3[4](vec3(251,188,110),vec3(163,118,81),vec3(21,102,159),vec3(182,222,243));
   if(palette==2)pal=vec3[4](vec3(252,211,153),vec3(88,123,163),vec3(174,193,201),vec3(230,194,136));
   c=pal[l]/255.*(1.13-.37*k+.077*sin(d*412.+sin(atan(x,y)*40.))+.055*cos(x*270.)*sin(y*378.))*(1.-.5*exp(-abs(k)*24.));
   if(k>.98)c+=vec3(.235,.22,.176);z=0.;
  }
  alpha=clamp(disc*R*.65,0.,1.);
 }else if(disc>-.6){
  if(sun){float ang=atan(y,x);c=vec3(1.,.48,.11);alpha=.77*exp(disc*(20.+5.*sin(127.*ang+clock)+8.*sin(357.*ang)));}
  else if(length(air)>0.){c=air;alpha=clamp((dot(pos,light.xy)+.22)*1.4,.03,1.)*(film?.678:.38)*exp(disc*falloff);}
 }
 if((sat||ice)&&abs(axis.z)>.0002){
  float zr=-t/axis.z,d=sqrt(s+zr*zr);
  if(zr>z&&d<2.35&&d>1.10){
   vec4 rc=vec4(0.);
   if(sat){
    rc=ring(d);rc.a=min(.988,rc.a*1.045);
    float f=(1.15+.68*sqrt(abs(lit)))*(axis.z*lit<0.?.51:1.)*(.98+.035*sin(1243.*d));
    float proj=dot(vec3(pos,zr),light);
    if(proj<0.)f*=.09+.91*clamp((d*d-proj*proj-.98)*24.,0.,1.);
    rc.rgb=(rc.rgb+vec3(.082,.071,.047))*f;
   }else if(abs(sin(d*116.))<.115&&d>1.57&&d<2.05)rc=vec4(.616,.698,.745,.34);
   if(rc.a>0.){float k=(1.-rc.a)*alpha;alpha=rc.a+k;c=(rc.rgb*rc.a+c*k)/alpha;}
  }
 }
 if(sun&&disc<0.){float g=.64*exp(-max(0.,sqrt(s)-1.)*1.55);c=mix(vec3(1.,.39,.08),c,alpha);alpha+=g*(1.-alpha);}
 if(!sun&&style==1&&alpha<1.){float haze=.05*max(0.,1.-length(pos+vec2(.45,-.24))/2.24);vec3 hc=kind==4?vec3(.2,.42,.7):sat?vec3(.62,.49,.34):vec3(.63,.65,.72);c=(c*alpha+hc*haze*(1.-alpha))/max(.00001,alpha+haze*(1.-alpha));alpha+=haze*(1.-alpha);}
 color=vec4(c,alpha);
}`
export const starVertex=`#version 300 es
precision highp float;
layout(location=0) in vec3 xyz;
layout(location=1) in vec2 info;
uniform vec3 rightV,upV,forwardV,lens;
out vec4 tint;
void main(){
 float depth=dot(xyz,forwardV);
 gl_Position=vec4(dot(xyz,rightV)*lens.x,dot(xyz,upV)*lens.y,0.,depth);
 float mag=info.x;
 gl_PointSize=mag>7.?1.:max(1.,4.-mag*.48)*lens.z;
 tint=vec4(info.y>.9?vec3(1.,.85,.7):vec3(.77,.86,1.),mag>7.?mag-8.:clamp(.42+(6.-mag)*.17,.3,1.));
}`
export const starFragment=`#version 300 es
precision highp float;
in vec4 tint;
out vec4 color;
void main(){vec2 p=gl_PointCoord*2.-1.;color=vec4(tint.rgb,tint.a*(1.-smoothstep(.08,1.,dot(p,p))));}`

// Positions in au or parent radii. Division by the view scale happens before upload.
// A single instanced strip draws every reference ellipse in the current system.
const projectMap=`
uniform vec3 eye,rightV,upV,forwardV;
uniform vec2 lens,shift;
uniform bool logarithmic;
out vec4 tint;
vec4 projectMap(vec3 p){
 float d=length(p);
 if(logarithmic&&d>0.)p*=log(1.+3.*d)/d;
 vec3 v=p-eye;
 float z=dot(v,forwardV);return vec4(lens*vec2(dot(v,rightV),dot(v,upV))+shift*z,0.,z);
}`
export const beltVertex=`#version 300 es
precision highp float;
layout(location=0) in vec3 orbit;
layout(location=1) in vec2 params;
uniform float elapsed,phase,size;
uniform vec3 sun;
${projectMap}
void main(){
 float d=orbit.x,kind=params.x,z=orbit.z;
 float a=orbit.y+(kind==1.?phase:kind==4.?0.:elapsed/(d*sqrt(d)));
 float r=d*sqrt(1.-z*z);
 gl_Position=projectMap(sun+vec3(r*cos(a),r*sin(a),d*z));
 gl_PointSize=size;
 tint=vec4(kind<2.?vec3(.922,.773,.596):vec3(.678,.776,.929),params.y*(kind==4.?.42:.68));
}`
export const pathVertex=`#version 300 es
precision highp float;
layout(location=0) in vec3 origin;
layout(location=1) in vec3 majorAxis;
layout(location=2) in vec3 minorAxis;
layout(location=3) in vec4 lineColor;
${projectMap}
void main(){
 float E=float(gl_VertexID)*.02181661565;
 gl_Position=projectMap(origin+majorAxis*cos(E)+minorAxis*sin(E));
 tint=lineColor;
}`
export const mapFragment=`#version 300 es
precision highp float;
in vec4 tint;
out vec4 color;
void main(){color=tint;}`
