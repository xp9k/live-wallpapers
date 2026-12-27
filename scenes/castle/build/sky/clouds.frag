#version 300 es
// A piece of a broken cloud layer seen from the ground, marched through its volume. Two pictures: light of
// a lamp from the left, the right, from behind the viewer and from behind the cloud; then cover and light
// of the sky. All times cover.
precision highp float;precision highp sampler3D;
out vec4 colour;
uniform sampler3D noise;
uniform int part;
uniform vec4 frame;          // left, bottom, width, height in units of the cloud (about one kilometre)
uniform vec2 corner,cells;   // of the cloud on the sheet, and its size, pixels
uniform vec4 look;           // height of the eye in radians, thickness of the layer, how torn 0..1, seed
uniform vec4 form;           // half width and half depth of the piece, how much of it is cloud, density
uniform vec4 grid;           //  size of the rolls: large, small, stretch along x, softness of the edge
uniform sampler2D plan;       // how thick the layer is over the ground, see plan.frag
// Noise is turned away from its axes, else its squares would be seen.
const mat3 turn=mat3(.80,.36,-.48,-.48,.86,-.16,.36,.36,.86);
// How much water is at a point, 0..1; not more than 0 outside.
float dense(vec3 p,bool fine){
  float c=texture(plan,p.xz/(form.xy*2.)+.5).r,h=p.y/look.y;
  if(c<-.75||h<-.12||h>1.25)return -1.;
  // A flat underside, a body, and a top that runs out: only where the layer is strong it reaches up.
  float s=c-1.5*(1.-smoothstep(-.10,.16,h))-1.35*smoothstep(.22,1.15,h);
  if(s<-.85)return -1.;
  vec3 q=turn*(vec3(p.x*grid.z,p.y*1.15,p.z)+look.w);
  float torn=clamp(look.z+.35-.5*h,0.,1.);
  vec4 mid=texture(noise,q*1.9+.31);
  s+=mix((mid.g-.47)*1.5,(mid.a-.5)*1.7,torn);
  if(fine){
    vec4 one=texture(noise,q*5.3+.17),two=texture(noise,q*14.7+.53);
    s+=mix((one.g-.47)*.72,(one.a-.5)*1.05,torn)+mix((two.g-.47)*.36,(two.a-.5)*.52,torn);
  }
  return s/grid.w;
}
float shade(vec3 p,vec3 way){
  float sum=0.,at=.008,step_=.016;
  for(int i=0;i<9;i++){sum+=clamp(dense(p+way*at,i<4),0.,1.)*step_;at+=step_;step_*=1.42;}
  return sum*form.w;
}
float glow(float t){return .40*exp(-t)+.34*exp(-t*.27)+.26*exp(-t*.075);}
float dice(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){
  vec4 sum=vec4(0.);
  float e=look.x,se=sin(e),ce=cos(e);
  vec3 up=vec3(0.,ce,se),go=vec3(0.,se,-ce);
  for(int s=0;s<3;s++){
    vec2 at=(gl_FragCoord.xy-corner+vec2(float(s)-1.,float((s*2)%3)-1.)*.33)/cells;
    float v=frame.y+at.y*frame.w;
    vec3 from=vec3(frame.x+at.x*frame.z,0.,0.)+up*v;
    float t=(-look.y*.35-v*ce)/se,end=(look.y*1.35-v*ce)/se,step_=max(.0055,(end-t)/200.),clear=1.;
    t+=dice(gl_FragCoord.xy+float(s)*17.3)*step_;
    vec4 light=vec4(0.),fresh=vec4(0.);
    int inside=0;
    for(int i=0;i<205;i++){
      if(t>end||clear<.006)break;
      vec3 p=from+go*t;
      float d=dense(p,true);
      if(d>0.){
        float part_=1.-exp(-min(d,1.)*step_*form.w);
        // The light changes slowly: it is looked up anew at every fourth step only.
        if(inside++%4==0)fresh=part==0?vec4(glow(shade(p,normalize(vec3(-1.,.24,.12)))),glow(shade(p,normalize(vec3(1.,.24,.12)))),
          glow(shade(p,normalize(vec3(.12,.27,1.)))),glow(shade(p,normalize(vec3(0.,.24,-1.)))))
          :vec4(1.,.62*glow(shade(p,vec3(.05,1.,.1))*.8)+.38*glow(shade(p,vec3(0.,-1.,.25))*.8),0.,0.);
        light+=clear*part_*fresh;
        clear*=1.-part_;
      }
      t+=d<-.9?step_*3.:step_;
    }
    sum+=light/3.;
  }
  // The frame of the drawing never cuts a cloud.
  vec2 at=(gl_FragCoord.xy-corner)/cells,m=smoothstep(vec2(0.),vec2(.05,.07),at)*smoothstep(vec2(0.),vec2(.05,.07),1.-at);
  colour=vec4((sum*m.x*m.y).rgb,part==0?sum.a*m.x*m.y:1.);
}
