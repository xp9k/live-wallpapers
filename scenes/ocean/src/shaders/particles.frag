varying float kind,alpha;
varying vec2 disc;
void main(){
  float r=length(disc);
  float opacity=1.-smoothstep(.06,1.,r);
  if(kind>.9 && kind<1.1){
    opacity=.58*smoothstep(.43,.8,r)*(1.-smoothstep(.79,1.,r));
    opacity+=.94*exp(-28.*dot(disc-vec2(-.33,.46),disc-vec2(-.33,.46)));
  }
  gl_FragColor=vec4(kind>1.5?vec3(1.,.86,.54):vec3(.78,.97,1.),alpha*opacity);
}
