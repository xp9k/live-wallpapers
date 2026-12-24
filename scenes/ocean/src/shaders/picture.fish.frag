uniform vec3 sunWay,skyLight;
uniform float sunLight;
varying vec3 facing;
// Sun and sky of lighting.js on the scales.
void main(){
  vec3 n=normalize(facing),eye=-normalize(location);
  float side=dot(n,eye),edge=1.;
  if(organ<.5){
    edge=clamp(side/max(fwidth(side),1e-4),0.,1.);
    if(edge<.02)discard;
  }else{
    if(side<0.)n=-n;
    // The rims of the fins and the tail: there is no other smoothing.
    if(organ<3.5){
      vec2 rim=min(1.-coord,organ<1.5?vec2(1.,coord.y):vec2(1.))/max(fwidth(coord),1e-4);
      edge=clamp(min(organ<1.5?rim.x:1.,rim.y),0.,1.);
    }
  }
  vec3 a=pigment(),sun=sunTint*sunLight;
  float metal=SPECIES==2?.46:.09,shine=pow(max(0.,dot(n,normalize(sunWay+eye))),SPECIES==2?300.:80.);
  vec3 c=a*(1.-metal)*.3183*(sun*max(0.,dot(n,sunWay))+skyLight*mix(vec3(.216,.571,.738),vec3(1.,.956,.871),n.y*.5+.5));
  c+=sun*shine*(SPECIES==2?2.4:.14)*mix(vec3(.04),a,metal);
  gl_FragColor=vec4(finish(submerged(c)),edge);
}
