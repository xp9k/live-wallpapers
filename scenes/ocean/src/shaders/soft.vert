// Soft corals and their like. The water moves them: roots hold, ends go with it.
// grain: how far out (0 root, 1 end), paleness of the end, chance of the branch, 1 for polyps and thin fingers.
// own: way of the ends in metres, chance of the colony, its height, 1 for the large ones near the eye.
attribute vec4 grain,own;
attribute vec3 flesh,second;
attribute float hollow;
varying vec3 at,facing,tint,pale;
varying vec4 part;
varying vec4 skin; // place on the texture, light in the crevices, chance of the colony
#ifdef POINTS
centroid varying vec3 lightOn,lightRim;
#endif
void main(){
  mat3 m=mat3(instanceMatrix);
  vec3 p=(instanceMatrix*vec4(position,1.)).xyz,root=instanceMatrix[3].xyz;
  float t=pulse.y,h=grain.x;
#if KIND==0
  // A fan is stiff in its plane and gives way across it; the twigs tremble a little.
  vec3 d=bend(root,h,own.x),across=normalize(m[2]);
  p+=.25*d+across*dot(d,across)+across*pulse.x*own.x*.16*h*h*sin(1.83*t+5.*position.x+4.*position.y+6.2832*grain.z);
#elif KIND==3
  // Every finger has a root of its own: waves run over the anemone.
  vec3 foot=root+2.2*m*vec3(position.x,0.,position.z);
  p+=bend(foot,h,own.x)+pulse.x*own.x*.3*h*h*vec3(sin(1.27*t+6.2832*grain.z),.2*sin(.93*t+9.*grain.z),cos(1.09*t+11.*grain.z));
#elif KIND==1||KIND==2||KIND==7
  p+=bend(root+.6*(p-root),h,own.x)+pulse.x*own.x*.12*h*h*vec3(sin(1.47*t+6.2832*grain.z),0.,cos(1.71*t+8.*grain.z));
#elif KIND==4
  float rim=dot(position.xz,position.xz);
  p+=bend(root,.35+.5*rim,own.x);
  p.y+=pulse.x*own.x*.35*rim*sin(.93*t+3.*atan(position.z,position.x)+6.2832*own.y);
  if(grain.w>.5)p+=pulse.x*.004*max(uv.y,0.)*vec3(sin(1.93*t+40.*position.x),0.,cos(1.67*t+40.*position.z));
#endif
  at=p;
  vec3 across_=vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]));
  facing=m*(normal/across_);
  facing/=max(length(facing),1e-6);
  tint=flesh;pale=second;part=grain;
  skin=vec4(uv,hollow,own.y);
#ifdef POINTS
  // Small things are lit at their points: that is far cheaper than at every pixel of a thin triangle.
  vec3 n=facing;
  if(grain.w>.5&&dot(n,cameraPosition-p)<0.)n=-n;
  softLight(p,n,grain.w>.5?THIN.y:THIN.x,hollow,lightOn,lightRim);
#endif
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}
