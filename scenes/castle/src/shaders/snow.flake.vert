uniform sampler2D snowFar;         // logarithm of the distance of what stands there
layout(location=4) in vec4 shine;  // light on it, from snow.shine.vert
uniform vec4 look;                 // how much larger than life: close to the eye, more for every metre; 1: the fir is drawn already; seconds since its last step
#ifndef FAR
flat out vec4 seat[5];             // the crystals of a clump: middle, number of the form, brightness
flat out vec4 turn[5];             // from the picture to the plane of the crystal
#endif
flat out vec4 body;                // radius and half streak in points, 0 dot 1 clump 2 pellet, smear
flat out vec4 tone;
flat out vec2 along;
flat out vec4 edge;                // three waves on the outline of a dot
out vec2 at;
vec3 pick(float n){return fract(more.xyz*vec3(17.13,23.71,31.37)*(1.+n*.37)+more.w*vec3(5.1,7.7,3.3)+n*vec3(.618,.382,.236));}
vec3 spun(vec3 v,vec3 axis,float c,float s){return v*c+cross(axis,v)*s+axis*dot(axis,v)*(1.-c);}
void main(){
  // Nobody sees it: no more work.
  gl_Position=vec4(2.,2.,0.,1.);
  body=vec4(0.);tone=vec4(0.);along=vec2(1.,0.);edge=vec4(0.);at=vec2(0.);
#ifndef FAR
  for(int i=0;i<5;i++){seat[i]=vec4(99.);turn[i]=vec4(0.);}
#endif
  vec3 spot=here.xyz+pace.xyz*look.w;
  float d=-spot.z,scale=820./d;
  vec2 p=vec2(640.+spot.x*scale,492.-(spot.y-2.3)*scale),out_=abs((p/size-cut.xy)/cut.zw*2.-1.);
  if(max(out_.x,out_.y)>1.12||here.w<=0.||pace.w<=0.)return;
  nature();
  // Far flakes are larger than they are: a true one would be a tenth of a pixel. None is wider than 9 points.
  float r=.5*wide*scale*(look.x+look.y*d);
  if(r>2.8)r=2.8+1.6*(1.-exp(-(r-2.8)/1.6));
  float seen=r*pixels/.75;
  float cover=pow(min(1.,seen),1.3)*min(1.,here.w)*pace.w;
  r=max(r,.75/pixels);
  // More or less snow: every flake comes and goes by itself.
  cover*=smoothstep(0.,1.,(range.w-own.y)/(.15*range.w+1.));
  cover*=smoothstep(range.x,range.x*1.07,d)*(1.-smoothstep(range.y*.94,range.y,d));
  // What stands before it hides it. On what it falls on it is gone, softly.
  float gap=exp(textureLod(snowFar,p/size,0.).r);
  if(look.z>.5)gap=min(gap,firAway(p));
  gap-=d;
  cover*=smoothstep(0.,.12+.012*d,gap);
  if(cover<.004)return;
  // The shutter of a camera is open for a 60th of a second: only what is fast leaves a streak.
  vec2 speed=vec2(pace.x+spot.x*pace.z/d,-(pace.y+(spot.y-2.3)*pace.z/d))*scale;
  float fast=length(speed),streak=fast/60.*smoothstep(1.2,3.6,length(pace.xyz));
  streak/=1.+streak/24.;
  // What is drawn out by its speed is a thin thread.
  r*=1.-.45*smoothstep(1.,5.,streak/r);r=max(r,.7/pixels);
  cover*=pow(2.*r/(2.*r+streak),mix(.40,.20,storm));
  // In a storm the snow comes in sheets that travel with the gusts.
  cover=min(1.,cover*mix(1.,mix(.5,1.6,smoothstep(.45,1.55,airPush(here.xyz))),smoothstep(.3,.8,storm)));
  along=speed/max(fast,1e-4);
  float form=pellet>.5?2.:1.;
#ifdef FAR
  form=0.;
#else
  if(r*pixels<1.9)form=0.;
#endif
  body=vec4(r,streak*.5,form,smoothstep(.3,1.4,streak*.5/r));
#ifndef FAR
  float t=breeze.y;
  if(form==1.){
    // A clump tumbles as a whole. A single crystal falls flat and rocks.
    vec3 axis=normalize(pick(9.)-.5+vec3(.01,.02,.03));
    float a=t*floor(mix(-170.,170.,own.w))*.01+more.w*6.283,c=cos(a),s=sin(a);
    int n=int(mix(1.,3.+more.z*2.99,step(.5,lump)));
    for(int i=0;i<n;i++){
      float k=float(i);
      vec3 q=pick(k),m=(pick(k+20.)-.5)*(n>1?1.05:0.),normal,u;
      if(n>1){
        normal=normalize(q-.5+vec3(.001));u=normalize(cross(normal,vec3(.31,.87,.38)));
        m=spun(m,axis,c,s);normal=spun(normal,axis,c,s);u=spun(u,axis,c,s);
      }else{
        float rock=.55*sin(rate*t+more.x*6.283);
        normal=normalize(vec3(rock+.2,1.,.35+.5*sin(rate*.5*t+more.y*6.283)));u=normalize(cross(normal,vec3(cos(a),.1,s)));
      }
      vec3 w=cross(normal,u);
      float big=n>1?mix(.46,.80,q.z):1.;
      // Seen from its edge a crystal is thin, but not thinner than the eye can see.
      float flat_=max(abs(normal.z),.02);
      vec2 thin=normalize(normal.xy+vec2(1e-4)),e=u.xy,f=w.xy;
      float grow=max(flat_,.20)/flat_-1.;
      e+=thin*dot(e,thin)*grow;f+=thin*dot(f,thin)*grow;
      float area=e.x*f.y-e.y*f.x;area=abs(area)<.01?.01:area;
      turn[i]=vec4(f.y,-f.x,-e.y,e.x)/(area*big);
      seat[i]=vec4(m.xy,floor(pick(k+40.).y*16.),.80+.28*abs(dot(normal,normalize(vec3(.3,.8,.5)))));
    }
  }
#endif
  edge=vec4(more.xyz*6.283,mix(.10,.26,more.w));
  tone=vec4(shine.rgb,cover);
  vec2 k=(corner()*2.-1.)*(vec2(r*1.35)+vec2(streak*.5,0.)+1./pixels);
  at=along*k.x+vec2(-along.y,along.x)*k.y;
  gl_Position=place(p+at);
}
