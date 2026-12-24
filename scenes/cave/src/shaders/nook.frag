// Adds one slice through the hemisphere of every pixel: the horizons on both sides are searched
// in the depth picture, and the open share between them is weighted by the cosine.
uniform vec4 lens;            // half width and height of the picture at 1 m, 1/size in pixels
uniform vec2 shift;           // centre of the lens
uniform float turn;
uniform float reach;
const int STEPS=9;
float metres(float d){return .2*60./(60.-d*(60.-.2));}
vec3 viewAt(vec2 uv){
  float z=metres(textureLod(depthMap,uv,0.).r);
  return vec3(((uv*2.-1.)+shift)*lens.xy*z,-z);
}
void main(){
  vec3 p=viewAt(st);
  gl_FragColor=vec4(1.,-p.z,0.,1.);
  if(-p.z>50.)return;
  vec2 px=lens.zw;
  vec3 l=viewAt(st-vec2(px.x,0.)),r=viewAt(st+vec2(px.x,0.)),b=viewAt(st-vec2(0.,px.y)),t=viewAt(st+vec2(0.,px.y));
  vec3 dx=abs(l.z-p.z)<abs(r.z-p.z)?p-l:r-p,dy=abs(b.z-p.z)<abs(t.z-p.z)?p-b:t-p;
  vec3 n=normalize(cross(dx,dy)),v=normalize(-p);
  float a=3.14159265*fract(dice(gl_FragCoord.xy)+turn),start=fract(dice(gl_FragCoord.yx+17.)+turn*7.31);
  vec2 way=vec2(cos(a),sin(a));
  vec2 stride=way*reach/(-p.z)/(2.*lens.xy);
  // The slice plane holds the look and the way on the screen.
  vec3 side=normalize(vec3(way,0.)-v*dot(vec3(way,0.),v)),axis=cross(side,v);
  vec3 flat_=n-axis*dot(n,axis);
  float weight=length(flat_);
  float tilt=atan(dot(flat_,side),dot(flat_,v));
  float open=0.;
  for(int s=0;s<2;s++){
    float sign_=s==0?-1.:1.;
    float low=sign_*1.5707963+tilt;       // horizon of the plain surface
    float best=cos(clamp(low,-3.1,3.1));
    for(int i=0;i<STEPS;i++){
      float q=(float(i)+start)/float(STEPS);
      vec3 to=viewAt(st+sign_*stride*q*q)-p;
      float far=length(to);
      if(far<1e-4)continue;
      float c=dot(to/far,v),fade=1.-clamp(far/reach*1.3-.3,0.,1.);
      best=max(best,mix(best,c,fade*step(.004,far)));
    }
    float h=sign_*acos(clamp(best,-1.,1.));
    h=tilt+clamp(h-tilt,-1.5707963,1.5707963);
    open+=.25*(-cos(2.*h-tilt)+cos(tilt)+2.*h*sin(tilt));
  }
  gl_FragColor=vec4(clamp(open*weight,0.,1.5),-p.z,0.,1.);
}
