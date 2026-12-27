// A white channel with a violet rim. Its upper end is lost in the clouds.
in vec4 at;
void main(){
  float x=abs(at.x),high=1.-smoothstep(430.,820.,at.z);
  if(at.w>1.5){
    // Rain scatters the light: bright close to the channel, a wide pale glow around it.
    float a=x*x,f=(.26/(1.+a*1500.)+.24/(1.+a*38.))*(1.-x)*(1.-x);
    colour=boltLook(vec3(.62,.74,1.)*1.5,min(.8,f*at.y)*high*high);
    return;
  }
  float core=exp(-x*x*4.5);
  colour=boltLook(mix(vec3(.50,.56,1.),vec3(1.,.97,1.),core)*(1.2+7.*at.y),min(1.,core*(.10+1.7*at.y))*high);
}
