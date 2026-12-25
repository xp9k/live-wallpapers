// Table of the light that is scattered more than once: height upwards, height of the body across.
varying vec2 st;
layout(location=0) out vec4 result;
void main(){
  vec2 at=(st*32.-.5)/31.;
  float sun=at.x*2.-1.,r=GROUND+.005+at.y*at.y*(TOP-GROUND-.01);
  vec3 toBody=vec3(sqrt(max(0.,1.-sun*sun)),sun,0.),second=vec3(0.),share=vec3(0.);
  for(int i=0;i<64;i++){
    float y=1.-(float(i)+.5)/32.,a=float(i)*2.3999632;
    vec3 way=vec3(cos(a)*sqrt(1.-y*y),y,sin(a)*sqrt(1.-y*y));
    float b=r*y,ground=b*b-r*r+GROUND*GROUND;
    bool down=y<0.&&ground>0.;
    float far=down?-b-sqrt(ground):toTop(r,y);
    vec3 pass=vec3(1.),light=vec3(0.),f=vec3(0.);
    for(int k=0;k<20;k++){
      float t=(float(k)+.3)/20.*far,part=far/20.;
      vec3 p=vec3(0.,r,0.)+way*t;
      float h=length(p);
      vec3 d=density(h-GROUND),scatter=RAYLEIGH*d.x+MIE*d.y,gone=loss(d),left=exp(-gone*part),over=(1.-left)/max(gone,vec3(1e-9));
      light+=pass*bands(lightAt(h,dot(p,toBody)/h))*scatter/(4.*PI)*over;
      f+=pass*scatter*over;
      pass*=left;
    }
    if(down){
      vec3 p=vec3(0.,r,0.)+way*far;
      float c=dot(normalize(p),toBody);
      light+=pass*lightAt(GROUND+.005,c)*max(0.,c)*.1/PI;
    }
    second+=light/64.;
    share+=f/64.;
  }
  result=vec4(second/(1.-share),1.);
}
