in vec2 at;
flat in vec4 glow;
out vec4 colour;
uniform vec4 swarm;
void main(){
  if(swarm.z>.5){
    float d=max(0.,1.-dot(at,at));
    colour=vec4(vec3(.86,1.,.46)*d*d*glow.x,0.);
    return;
  }
  // A crisp core and round it two flat washes of light with the edge of a brush.
  float d=length(at),e=.75/pixels,a=atan(at.y,at.x)+glow.z,core=glow.y*(.7+.3*glow.x);
  float brush=1.+.05*sin(a*2.+glow.z*5.)+.03*sin(a*3.+glow.z*3.);
  float inner=1.-smoothstep(-e,e,d-core);
  float ring=1.-smoothstep(-e,e,d-core*1.75*brush);
  float wash=1.-smoothstep(-e*1.5,e*1.5,d-core*3.7*brush);
  float veil=1.-smoothstep(-e*2.,e*2.,d-core*7.2*(2.-brush));
  float light=glow.x;
  vec3 c=vec3(.42,.62,.08);
  float shine=glow.w*pow(max(0.,1.-d/(core*15.5)),2.2)*.34;
  float cover=max(max(veil*.13,wash*.32),shine+veil*.07*glow.w)*light;
  c=mix(c,vec3(.72,.86,.16),ring);
  cover=mix(cover,min(1.,light*1.3),ring);
  c=mix(c,vec3(1.,.98,.62),inner);
  cover=mix(cover,min(1.,light*2.6),inner);
  colour=vec4(toScreen(c),1.)*cover;
}
