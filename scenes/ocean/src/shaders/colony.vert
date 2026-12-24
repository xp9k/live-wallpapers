uniform float t;
uniform sampler2D specimens;
attribute vec4 variety;
varying vec2 tile;
varying vec3 site,tint;
varying float species,height;
void main(){
  species=variety.x;
  tint=instanceColor;
  height=uv.y;
  vec2 within=vec2(variety.y<0.?1.-uv.x:uv.x,uv.y);
  if(species==3.)within.y=.255+.51*within.y;
  tile=(vec2(mod(species,2.),1.-floor(species*.5))+.009+.982*within)*.5;
  vec3 center=instanceMatrix[3].xyz;
  vec3 local=position;
  float radius=length(local.xy*1.95);
  float bulk=sqrt(max(0.,1.-radius*radius));
  float ridges=flow(vec3(uv*6.,variety.w));
  float knobs=textureLod(specimens,tile,2.).g;
  float shell=species==0.?.08:(species==3.?.52:.32);
  local.z=shell*(.69*bulk+.37*ridges+.14*knobs-.34);
  local.x+=variety.z*local.y;
  local.y+=.045*ridges+variety.y*.043*local.x;
  if(species==0.||species==2.){
    float current=flow(vec3(uv*3.,.35*t+variety.w));
    float bend=height*height*(species==0.?.024:.049);
    local.x+=bend*(sin(t*.72+variety.w+height*1.8)+current);
    local.z+=bend*1.55*sin(t*.58+variety.w+local.x*2.);
    local.y+=bend*current;
  }
  site=(instanceMatrix*vec4(local,1.)).xyz;
  // Keep the roots aligned on the sloping bank as the crown projects forward.
  site.xy*=site.z/center.z;
  gl_Position=projectionMatrix*viewMatrix*vec4(site,1.);
}
