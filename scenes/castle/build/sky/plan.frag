#version 300 es
// The plan of a piece of a cloud layer, seen from above: how thick it is, 0..1, not more than 0 in the gaps.
precision highp float;precision highp sampler3D;
out vec4 colour;
uniform sampler3D noise;
uniform vec4 look,form,grid;   // see clouds.frag
void main(){
  vec2 at=gl_FragCoord.xy/vec2(1024.,512.)*2.-1.,g=at*form.xy;
  mat2 turn=mat2(.87,.49,-.49,.87);
  vec2 q=turn*(g*vec2(grid.z,1.))+look.w*vec2(1.7,.9);
  vec4 wide=texture(noise,vec3(q*.17,look.w*.13)),broad=texture(noise,vec3(q*.47+.3,look.w*.29));
  // The outline is anything but an oval.
  float r=length(at*vec2(1.,.95)+(wide.gb-.47)*vec2(.9,.7)+(broad.ra-.5)*.8);
  float edge=max(abs(at.x),abs(at.y));
  float low=wide.r*.5+broad.r*.5;
  // Large and small rolls lie side by side.
  float big=texture(noise,vec3(q*grid.x+(broad.rg-.5)*.12,look.w*.41)).g,small=texture(noise,vec3(q*grid.y+(broad.ga-.5)*.18,look.w*.57)).g;
  float roll=mix(big,small,smoothstep(.42,.58,wide.a*.4+broad.b*.6));
  colour=vec4(form.z-.95*smoothstep(.25,.95,r)-1.8*smoothstep(.70,.97,edge)+(low-.5)*2.6+(roll-.47)*2.1);
}
