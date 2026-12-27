varying vec3 palmP,palmN,palmC;
varying vec4 palmV;
varying float palmCloud;
uniform sampler2D palmBark,palmFibre;
// Tilts a normal by the relief of a picture: its height here and one pixel to the right and up.
vec3 palmTilt(vec3 n,float here,float right,float above,float deep){
  vec3 x=dFdx(palmP),y=dFdy(palmP),a=cross(y,n),b=cross(n,x);
  float area=dot(x,a);
  return normalize(abs(area)*n-deep*sign(area)*((right-here)*a+(above-here)*b));
}
void main(){
  vec3 n=normalize(palmN),v=normalize(cameraPosition-palmP),skin=palmC;
  vec2 at=palmV.xy,right=dFdx(at),above=dFdy(at);
  float kind=palmV.z,gloss=.02,hollow=1.;
  if(kind<.5){
    vec4 bark=textureGrad(palmBark,at,right,above);
    n=palmTilt(n,bark.a,textureGrad(palmBark,at+right,right,above).a,textureGrad(palmBark,at+above,right,above).a,.02);
    skin*=bark.rgb;
    hollow=.35+.65*smoothstep(.35,.75,bark.a);
  }else if(kind<1.5||kind>2.5){
    float f=textureGrad(palmFibre,at,right,above).r;
    n=palmTilt(n,f,textureGrad(palmFibre,at+right,right,above).r,textureGrad(palmFibre,at+above,right,above).r,.006);
    skin*=.35+1.1*f;
    hollow=.5+.5*f;
  }else{
    // Smooth green husk with brown scuffs and faint ribs.
    float scuff=textureLod(palmFibre,at*vec2(.7,.3),4.).r*.6+textureLod(palmFibre,at*vec2(1.,.5),2.5).r*.4;
    skin=mix(skin*(.8+.4*textureGrad(palmFibre,at*vec2(1.,.12),right,above*.12).r),vec3(.17,.115,.065),.55*smoothstep(.56,.76,scuff));
    gloss=.07;
  }
  // Bark soaks up the rain.
  skin*=1.-.38*weather.w;
  gloss+=.03*weather.w;
  float open=palmV.w*hollow,facing=dot(n,toLamp);
  vec3 light=lampTint*palmCloud*palmWithin(palmP,normalize(palmN),.06),h=normalize(toLamp+v);
  vec3 c=skin*(light*max(0.,facing)+skyLight(n)*open);
  c+=light*max(0.,facing)*gloss*pow(max(0.,dot(n,h)),24.)*2.;
  vec3 r=reflect(-v,n);
  c+=skyAt(vec3(r.x,abs(r.y),r.z),5.)*(gloss*.5+gloss*1.6*pow(1.-clamp(dot(n,v),0.,1.),5.))*open*open*smoothstep(-.6,.5,r.y);
  gl_FragColor=vec4(c,1.);
}
