uniform sampler2D snowFar;
flat out vec4 tone;
flat out vec4 body;                // radius, half streak, 1 for a puff, a place in the noise
flat out vec2 along;
out vec2 at;
void main(){
  if(here.w<=0.){gl_Position=vec4(2.,2.,0.,1.);tone=vec4(0.);body=vec4(0.);along=vec2(0.);at=vec2(0.);return;}
  float d=max(-here.z,.5),scale=820./d,life=1.-here.w,cloud=step(mix(.93,.50,pace.w),more.w);
  vec2 p=vec2(640.+here.x*scale,492.-(here.y-2.3)*scale);
  // Loose snow is mostly grains. From the fir half of it are puffs of the finest powder, which grow thin as they go.
  float r=cloud>0.?mix(.07,.34,sqrt(life))*(.6+.8*more.x)*scale:(.0016+.0022*more.z)*scale*(1.+d/7.),seen=r*pixels/.7;
  float cover=here.w<=0.?0.:cloud>0.?.20*(1.-life)*smoothstep(0.,.12,life):min(1.,seen)*mix(.62,.30+.25*more.y,pace.w)*smoothstep(0.,.05,life)*min(1.,here.w*3.);
  r=max(r,.7/pixels);
  float gap=min(exp(textureLod(snowFar,p/size,0.).r),firAway(p))-d;
  cover*=cloud>0.?smoothstep(-.3,.35+.012*d,gap):smoothstep(-.02,.05+.008*d,gap);
  vec2 speed=vec2(pace.x+here.x*pace.z/d,-(pace.y+(here.y-2.3)*pace.z/d))*scale;
  float fast=length(speed),streak=cloud>0.?0.:fast/60.;
  cover*=pow(2.*r/(2.*r+streak),.5);
  along=speed/max(fast,1e-4);
  body=vec4(r,streak*.5,cloud,more.y);
  tone=vec4(toScreen(air(snowlight(here.xyz,1.-.6*cloud),d)),cover);
  vec2 k=(corner()*2.-1.)*(vec2(r*1.3)+vec2(streak*.5,0.)+1./pixels);
  at=along*k.x+vec2(-along.y,along.x)*k.y;
  gl_Position=cover<.004?vec4(2.,2.,0.,1.):place(p+at);
}
