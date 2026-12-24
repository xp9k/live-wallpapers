uniform sampler2D weave,border;     // r cover, g height, b and a its slopes
uniform sampler2D net,age,tear;
uniform vec4 size;
uniform float torn;              // length of the torn part in metres
uniform vec3 worn;               // thinned by the sun: from, to, share
#if NUM_DIR_LIGHT_SHADOWS>0
  uniform mat4 directionalShadowMatrix[NUM_DIR_LIGHT_SHADOWS];
#endif
varying vec2 cloth;
varying vec3 across,down,front,back;
varying vec4 tilt;
varying float straight,sun;
vec3 foldLight(vec3 n){
  vec3 a=normalize(across),d=normalize(down);
  bool face=dot(n,cross(d,a))>0.;
  return (face?front:back)*clamp(1.+dot(vec2(dot(n,a),dot(n,d)),face?tilt.xy:tilt.zw),.15,2.5);
}
// What stands behind the cloth shows through it as a blur: sky in the middle panes, vines above
// and below them, and between them the dark bars of the casement.
float behind(vec3 p){
  vec3 way=p-cameraPosition;
  float high=p.y-way.y/way.z*(p.z+.1);
  vec3 from=smoothstep(vec3(-.02,.5,.93),vec3(.06,.57,1.),vec3(high)),to=1.-smoothstep(vec3(.45,.83,1.36),vec3(.51,.89,1.44),vec3(high));
  // The threads catch some light in front of the bars too.
  vec3 pane=from*to;
  return dot(pane,vec3(.5+.2*cos(high*20.-7.4),1.2,.36))+.34*(from.x*to.z-pane.x-pane.y-pane.z);
}
// Creases of many years in a drawer.
vec2 crumple(vec2 p){
  return .13*vec2(cos(p.x*41.+2.2*sin(p.y*13.)),cos(p.y*27.+2.5*sin(p.x*17.+p.y*5.)));
}
// The lace at a place in metres: share of thread, 0..1, height and slopes of the threads.
vec4 lace(vec2 p){
  // Inside a branch the card cannot find the size of a pixel by itself.
  vec2 px=dFdx(p),py=dFdy(p);
  float side=min(p.x,size.z-p.x);
  vec4 thread=texture2D(weave,p/vec2(.42,.84));
  if(side<.0395){
    vec2 fine=vec2(p.x>side?-25.:25.,1./.84);
    thread=textureGrad(border,vec2(clamp(side/.04,.01,.99),p.y/.84),px*fine,py*fine);
    if(p.x>side)thread.z=1.-thread.z;
  }
  // The slope of threads .0016 m high over two texels of .00041 m.
  thread.zw=(thread.zw-.502)*3.4;
  // The ground is a fine net, the motifs are sewn on it.
  float sewn=smoothstep(.7,.9,thread.x);
  thread.x*=mix((.92+.25*texture2D(net,p/.024).r)*(1.-worn.z*smoothstep(worn.x,worn.y,p.x/size.z)),1.,sewn);
  // Heading: the cloth is doubled and stitched.
  thread.x=mix(thread.x,.9,1.-smoothstep(.032,.034,p.y));
  float low=p.y-size.w+torn;
  if(low>0.){
    vec2 fine=vec2(1./size.z,-1./torn);
    float whole=textureGrad(tear,vec2(p.x/size.z,1.-low/torn),px*fine,py*fine).r*2.;
    // Where the ground is worn away only its thicker threads are left.
    thread.x*=smoothstep(1.05-1.1*whole,1.35-1.1*whole,thread.x);
    thread=mix(thread,vec4(.94,.8,0.,0.),clamp(whole*1.1-1.1,0.,1.));
  }
  return thread;
}
