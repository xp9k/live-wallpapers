varying vec3 at,eye,lampward,center,extent,right,up;
varying vec4 coat,air;
uniform sampler2D noise;
uniform vec3 cornice[2];
// Entry and exit of a ray through a box.
vec2 pass(vec3 from,vec3 dir,vec3 c,vec3 s,out vec3 near){
  vec3 m=1./dir,n=m*(from-c),k=abs(m)*s;
  near=-n-k;
  vec3 far=k-n;
  return vec2(max(max(near.x,near.y),near.z),min(min(far.x,far.y),far.z));
}
void main(){
  vec3 dir=normalize(at-eye),target=eye+dir*focus;
  vec3 sum=vec3(0.),t;
  float hits=0.,fine=log2(1.+.1*distance(eye,at));
  // Rays from several points of the lens meet in the plane of the window and part again behind it.
  for(int i=0;i<RAYS;i++){
    float a=float(i)*2.39996,r=sqrt((float(i)+.5)/float(RAYS))*.5*aperture*focus;
    vec3 from=eye+(right*cos(a)+up*sin(a))*r,ray=normalize(target-from);
    vec2 span=pass(from,ray,center,extent,t);
    if(span.x>span.y||span.y<0.)continue;
    vec3 hit=from+ray*span.x,n=-sign(ray)*step(span.x,t);
    vec2 wall=abs(n.y)>.5?hit.xz:vec2(hit.x+hit.z,hit.y);
    float stain=textureLod(noise,wall*vec2(.21,.035),fine).g,faded=textureLod(noise,wall*.06,max(0.,fine-1.8)).r;
    vec3 body=coat.rgb*(.62+.45*stain+.4*faded);
    vec2 shade=pass(hit+n*.02,lampward,cornice[0],cornice[1],t);
    float sun=max(0.,dot(n,lampward))*(shade.x<shade.y&&shade.y>0.?.12:1.);
    vec3 light=lampLight*sun/3.1416+dome*(.62+.3*n.y);
    vec3 mirror=reflect(ray,n);
    float polish=coat.a*step(abs(n.y),.5)*(.06+.94*pow(max(0.,1.-abs(dot(ray,n))),5.));
    sum+=mix(body*light,heaven(mirror.y),polish);
    hits++;
  }
  if(hits<.5)discard;
  float cover=hits/float(RAYS);
  gl_FragColor=vec4(mix(sum/hits,air.rgb,air.a)*cover,cover);
}
