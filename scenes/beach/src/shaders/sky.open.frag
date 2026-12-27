// What an open sky sends to level ground, whatever the weather is. Apart from sky.gather.frag: in one
// shader their loops keep the compiler of Direct3D busy for minutes.
layout(location=0) out vec4 result;
void main(){
  vec3 sum=vec3(0.);
  for(int j=0;j<8;j++)for(int i=0;i<24;i++){
    float y=(float(j)+.5)/8.,a=(float(i)+.5)/24.*6.2831853,s=sqrt(1.-y*y);
    sum+=airAt(vec3(cos(a)*s,y,sin(a)*s))*y*2./192.;
  }
  result=vec4(sum,1.);
}
