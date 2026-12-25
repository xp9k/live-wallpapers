// A picture of the cumulus as the eye sees them, a strip at a time.
varying vec2 st;
layout(location=0) out vec4 light;
layout(location=1) out vec4 distance_;
uniform mat4 skyToWorld;
uniform vec4 skyWindow; // the part of the screen, in its own units -1..1: left, bottom, width, height
uniform float skyPixel;
void main(){
  vec4 p=skyToWorld*vec4(skyWindow.xy+st*skyWindow.zw,1.,1.);
  vec3 d=normalize(p.xyz/p.w-cameraPosition);
  float where=1e4;
  light=vec4(0.,0.,0.,1.);
  if(d.y>.0004){
    float jitter=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    light=cumulus(d,skyPixel,jitter,where);
    light=throughAir(light,d,where,airAt(d));
  }
  distance_=vec4(where*1e-3,0.,0.,1.);
}
