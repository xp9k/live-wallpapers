// The sky as the eye sees it, behind everything.
varying vec2 st;
layout(location=0) out vec4 result;
uniform mat4 skyToWorld,skyFromWorld;
uniform vec4 skyWindow;
uniform sampler2D skyMoon;
uniform vec4 skyTurn; // turn of the stars: cosine and sine, brightness of the stars, of the Milky Way
vec2 reelPlace(vec3 way){vec4 q=skyFromWorld*vec4(way+cameraPosition,1.);return (q.xy/q.w-skyWindow.xy)/skyWindow.zw;}
float chance(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 stars(vec3 d,float pixel){
  // Stars turn around the pole, low over the sea.
  d.xy=mat2(skyTurn.x,skyTurn.y,-skyTurn.y,skyTurn.x)*d.xy;
  d.yz=mat2(.92,.39,-.39,.92)*d.yz;
  vec3 a=abs(d),sum=vec3(0.);
  float side=a.x>a.y&&a.x>a.z?1.:a.y>a.z?2.:3.,big=max(a.x,max(a.y,a.z));
  vec2 uv=(side==1.?d.yz:side==2.?d.zx:d.xy)/big;
  side+=3.*step(0.,side==1.?d.x:side==2.?d.y:d.z);
  for(int k=0;k<2;k++){
    float n=k==0?58.:23.;
    vec2 at=uv*n+97.*side+31.*float(k),cell=floor(at),f=at-cell;
    vec2 place=.18+.64*vec2(chance(cell+.3),chance(cell+7.7));
    float r=length(f-place)/n*big,luck=chance(cell+19.1),hue=chance(cell+3.7);
    // Every magnitude has almost three times as many stars as the one before.
    float bright=(k==0?.0016:.012)*pow(max(luck,.002),-1.05)*step(luck,k==0?.55:.4);
    float wide=max(pixel*.62,2.6e-4);
    float twinkle=1.+skyAge.w*.32*sin(breeze.y*round(500.+300.*hue)*.01+luck*600.);
    sum+=min(bright,.6)*twinkle*exp(-r*r/(wide*wide))*(1.5*1e-3/wide*.45)*mix(vec3(.72,.84,1.),vec3(1.,.84,.66),hue*hue);
  }
  // The Milky Way: a soft band with dark lanes.
  vec3 pole=normalize(vec3(.62,.35,.7));
  float off=dot(d,pole);
  vec3 q=d*1.7;
  float lumps=texture(skyNoise,q*.31).a*.6+texture(skyNoise,q*.83).a*.4;
  float band=exp(-off*off/.028)*(.35+1.5*smoothstep(.38,.66,lumps))*(1.-.75*exp(-off*off/.0016)*smoothstep(.4,.6,texture(skyNoise,q*.55+.3).a));
  return sum*skyTurn.z+band*vec3(.0065,.0072,.0088)*skyTurn.w;
}
void main(){
  vec4 p=skyToWorld*vec4(st*2.-1.,1.,1.);
  vec3 d=normalize(p.xyz/p.w-cameraPosition);
  float pixel=length(fwidth(d))*.72;
  d.y=max(d.y,0.);
  vec3 light=airAt(d);
  vec3 left=lightAt(GROUND+.02,d.y);
  vec4 high=cirrus(d);
  vec3 behind=vec3(0.);
  if(skyTurn.z>0.)behind+=stars(d,pixel)*left;
  // The disc of the sun is a little larger than the real one, as a lens shows it.
  float toDisc=acos(clamp(dot(d,toSun),-1.,1.));
  if(toDisc<.02&&phase.w<.5){
    float r=toDisc/.0056,limb=.45+.55*sqrt(max(0.,1.-r*r));
    vec3 sun=left*vec3(1.1,1.17,1.27);
    behind+=sun*(58.*limb/max(.12,max(sun.r,sun.g)))*smoothstep(0.,.12,sun.r)*(1.-smoothstep(1.-pixel/.0056,1.+pixel/.0056,r));
  }
  float moonDisc=acos(clamp(dot(d,toMoon),-1.,1.)),size=.0098;
  if(moonDisc<size+2.*pixel&&toMoon.y>-.02){
    vec3 across=normalize(cross(vec3(0.,1.,0.),toMoon)),up=cross(toMoon,across);
    vec2 v=vec2(dot(d,across),dot(d,up))/size;
    float r=length(v),edge=1.-smoothstep(1.-1.2*pixel/size,1.+.8*pixel/size,r);
    vec3 n=vec3(v,sqrt(max(0.,1.-r*r)));
    // A little before full: the rim on the left falls into shadow.
    float lit=smoothstep(-.1,.4,dot(n,normalize(vec3(.3,.08,.95))));
    float tone=textureGrad(skyMoon,.5-vec2(v.x,v.y)*.497*vec2(-1.,1.),vec2(pixel/size*.5,0.),vec2(0.,pixel/size*.5)).r;
    vec3 moon=mix(vec3(1.,.9,.74),vec3(1.),smoothstep(.01,.12,d.y))*(tone*1.9*lit+.004)*max(.0,1.-phase.x*.55);
    behind=mix(behind,moon*(.35+.65*left),edge);
    light*=1.-.25*edge*phase.w;
  }
  light=(light+behind)*high.a+high.rgb;
  vec2 at=(st*2.-1.-skyWindow.xy)/skyWindow.zw;
  if(at.y>0.){
    vec4 near=reel(d,at);
    light=light*near.a+near.rgb;
  }
  result=vec4(light,1.);
}
