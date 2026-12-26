layout(location=0) in vec4 home;   // x, y, pixels per metre, y of the ground under it
layout(location=1) in vec4 own;    // four random numbers
uniform vec4 swarm;                // how many are out 0..1, count, 1: only the light on near things
out vec2 at;
flat out vec4 glow;                // light 0..1, radius of the core in pixels, turn of the halo, 1: a large near one
void main(){
  float t=breeze.y,rank=float(gl_InstanceID)/swarm.y;
  // Whole hundredths: the paths close with the period of the wind.
  vec4 rate=floor(vec4(9.,17.,12.,31.)+own*vec4(14.,22.,16.,30.))*.01;
  vec2 way=vec2(1.05*sin(t*rate.x+own.x*6.283)+.42*sin(t*rate.y+own.y*6.283)+.1*sin(t*rate.w*2.+own.z*6.283),
    .36*sin(t*rate.z+own.z*6.283)+.17*sin(t*rate.w+own.w*6.283)+.05*sin(t*rate.y*4.+own.x*6.283));
  vec2 p=home.xy+way*home.z;
  p+=wind(p)*home.z*vec2(.07,.05);
  p.y=min(p.y,home.w-home.z*.05);
  // A breath: up in a second, down slowly; neighbours follow each other a little.
  float turn=t*floor(95.+own.w*85.)*.01+own.y*6.283-p.x*.0022;
  float breath=pow(max(0.,.5+.5*sin(turn+.55*sin(turn))),2.4);
  float light=breath*smoothstep(0.,.07,swarm.x-rank);
  // One in seven comes close to the eye and shines around itself.
  float large=step(.86,own.z)*step(45.,home.z);
  float core=max(home.z*.0098*(.75+.5*own.z)*(1.+.35*large),.5);
  vec2 k=corner()*2.-1.;
  float r=core*(8.4+7.6*large)+1.5;
  vec2 q=p+k*r;
  at=k*r;
  if(swarm.z>.5){
    // A pool on the ground below, weaker when it flies high.
    float high=(home.w-p.y)/home.z;
    q=vec2(p.x,mix(p.y,home.w,.75))+k*home.z*vec2(.62,.62*clamp((home.w-397.)/330.,.25,.6));
    at=k;
    light*=.62*min(1.,7./sqrt(swarm.y))/(1.+high*high*3.5);
  }
  glow=vec4(light,core,own.x*6.283,large);
  gl_Position=light<.004?vec4(2.,2.,0.,1.):place(q);
}
