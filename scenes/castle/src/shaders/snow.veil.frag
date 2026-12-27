in vec2 at;
in vec4 body;
uniform sampler2D snowNoise;
uniform vec4 blow;
uniform vec4 net;      // see snow.veil.vert
uniform vec4 course;   // direction of the falling snow, size of the shreds, -
uniform vec4 flow;     // how far the sheets of noise have moved, in their own lengths
out vec4 colour;
void main(){
  // Along and across the way of the snow.
  vec2 p=vec2(dot(at,course.xy),dot(at,vec2(-course.y,course.x)))/course.z;
  float wide=texture(snowNoise,vec2(p.x/2300.-flow.x,p.y/1250.)).r;
  float shred=texture(snowNoise,vec2(p.x/1500.-flow.y,p.y/420.+wide*.22)).g;
  float line=texture(snowNoise,vec2(p.x/2900.-flow.z,p.y/300.+shred*.03)).b;
  float a=smoothstep(.36,.74,wide*.5+shred*.5);
  a=blow.w*mix(.03+.26*a,.12+1.30*a,body.a)*(.80+.40*line);
  a=clamp(a,0.,.88)*(1.-smoothstep(net.w-.13,net.w,at.y/size.y));
  colour=vec4(toScreen(body.rgb),1.)*a;
}
