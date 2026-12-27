// Light that reaches a point of the fir.
uniform sampler3D firRoom;            // round the fir: share of sun or moon that the castle lets pass, light of its lamps
uniform vec4 roomLow,roomSize;
uniform highp sampler2D firShade;     // the fir as the sun sees it
uniform vec4 shadeRows[3];
uniform vec4 shadeHow;                // metres from its front to its back, softness in shares, 1 / metres that light goes through needles
vec2 room(vec3 p){vec2 v=textureLod(firRoom,(p-roomLow.xyz)/roomSize.xyz,0.).rg;v.y*=v.y;return vec2(v.x,v.y/(1.-min(v.y,.996)));}
// Needles let a part of the light through: it fades with the way behind the first of them.
float sunlit(vec3 p,float turn,int taps){
  vec4 h=vec4(p,1.);
  vec3 q=vec3(dot(shadeRows[0],h),dot(shadeRows[1],h),dot(shadeRows[2],h))*.5+.5;
  float sum=0.;
  for(int i=0;i<taps;i++){
    float r=sqrt((float(i)+.5)/float(taps)),a=turn*6.283+float(i)*2.4;
    float gap=(q.z-textureLod(firShade,q.xy+vec2(cos(a),sin(a))*r*shadeHow.y,0.).r)*shadeHow.x;
    sum+=exp(-max(gap-.05,0.)*shadeHow.z);
  }
  return sum/float(taps);
}
const vec3 lamps=vec3(1.,.60,.25);
