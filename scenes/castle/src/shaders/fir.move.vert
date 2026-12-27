// Where every point of the fir is at this moment: written into a buffer once, read by the shadow and by the picture.
// SHOOT: a shoot with its needles goes and turns as one stiff thing, otherwise a point of wood or snow. See fir.sway.glsl.
uniform vec4 boxLow,boxSize;          // metres of the packed places
layout(location=0) in vec3 rest;
layout(location=1) in uvec2 who;      // side twig, branch; 65535: none, the trunk
layout(location=2) in vec2 along;     // place on the branch, on the twig
layout(location=3) in vec3 way;       // normal of a point, direction of a shoot
#ifdef SHOOT
layout(location=4) in vec2 form;      // roll, length: 1 is as long as the kinds are made
out vec4 spot;                        // metres, size
out vec4 spin;                        // quaternion
#else
out vec4 spot;                        // metres, snow on the branch
out vec4 spin;                        // normal
#endif
int one(uint n){return n==65535u?-1:int(n);}
void main(){
  int twig=one(who.x),branch=one(who.y);
  vec3 p=boxLow.xyz+rest*boxSize.xyz,y=normalize(way);
#ifdef SHOOT
  // The frame of build/fir/export.mjs: x level, z up, both turned about the shoot by its roll.
  vec3 x=cross(y,vec3(0.,1.,0.));
  x=dot(x,x)>1e-6?normalize(x):vec3(1.,0.,0.);
  vec3 z=cross(x,y);
  float a=form.x*6.2832;
  x=x*cos(a)-z*sin(a);
  vec3 at;vec4 turn;
  growth(branch,along.x,twig,along.y,p,at,turn);
  spot=vec4(at,form.y);
  vec3 u=spun(turn,y),v=spun(turn,x);
  z=cross(v,u);
  // The three axes as a quaternion.
  float t=v.x+u.y+z.z;
  vec4 q;
  if(t>0.){float s=sqrt(t+1.)*2.;q=vec4((u.z-z.y)/s,(z.x-v.z)/s,(v.y-u.x)/s,.25*s);}
  else if(v.x>u.y&&v.x>z.z){float s=sqrt(1.+v.x-u.y-z.z)*2.;q=vec4(.25*s,(u.x+v.y)/s,(z.x+v.z)/s,(u.z-z.y)/s);}
  else if(u.y>z.z){float s=sqrt(1.+u.y-v.x-z.z)*2.;q=vec4((u.x+v.y)/s,.25*s,(z.y+u.z)/s,(z.x-v.z)/s);}
  else{float s=sqrt(1.+z.z-v.x-u.y)*2.;q=vec4((z.x+v.z)/s,(z.y+u.z)/s,.25*s,(v.y-u.x)/s);}
  spin=q;
#else
  spot=vec4(grown(branch,along.x,twig,along.y,p,y),snowOn(branch));
  spin=vec4(normalize(y),0.);
#endif
  gl_Position=vec4(0.,0.,0.,1.);gl_PointSize=1.;
}
