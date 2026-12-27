// Glass balls: each hangs from a loop under its bough and swings.
layout(location=0) in vec4 where;   // metres now, radius
layout(location=1) in vec4 hook;    // unit vector from its middle up to the loop, turn in radians
layout(location=2) in vec4 kind;    // colour of its lacquer, 1 with ribs, a random number, metres from the middle to the bough
layout(location=3) in vec4 near0;   // the four brightest bulbs round it: from its middle in radii, radius of the bulb in them
layout(location=4) in vec4 near1;
layout(location=5) in vec4 near2;
layout(location=6) in vec4 near3;
layout(location=7) in vec4 circuit4;
layout(location=8) in vec4 along4;
layout(location=9) in vec4 own4;
out vec2 on;                        // point of the picture
out vec2 own;                       // in radii from the middle, y up to the loop
flat out vec3 axisX,axisY,axisZ;    // to the right, to the loop, to the eye
flat out vec4 look;
flat out vec3 scale;                // points of the screen for a radius, metres to the eye, turn
flat out vec3 gleam[4];             // light of the bulbs
flat out vec4 spot[4];              // where they are
void main(){
  vec3 at=where.xyz,p=seen(at);
  axisZ=normalize(viewer-at);
  axisY=normalize(hook.xyz-axisZ*dot(hook.xyz,axisZ));
  axisX=cross(axisY,axisZ);
  look=kind;look.w=kind.w/where.w;
  scale=vec3(where.w*p.z*pixels,-at.z,hook.w);
  for(int i=0;i<4;i++)gleam[i]=bulb(circuit4[i],along4[i],own4[i]);
  spot[0]=near0;spot[1]=near1;spot[2]=near2;spot[3]=near3;
  float pad=1.5/scale.x;
  own=mix(vec2(-1.-pad),vec2(1.+pad,look.w+.1),corner());
  on=p.xy+vec2(axisX.x*own.x+axisY.x*own.y,-axisX.y*own.x-axisY.y*own.y)*where.w*p.z;
  gl_Position=place(on);
}
