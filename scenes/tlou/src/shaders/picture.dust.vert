// Motes in the air, seen where light falls into the room.
layout(location=0) in vec4 seed;
uniform float time,wind,day,gold,dust,pixel;
out float alpha,soft;
void main(){
  float t=time,z=seed.z;
  // Some float close to the right curtain, the others everywhere.
  float side=1.-step(.24,seed.w),speed=.35+z*z*1.5+side*.65;
  float cycle=fract(seed.x+t*.005*speed*(.3+wind));
  float x=mix(fract(seed.x+t*.00065*speed*(.3+wind)),.84+cycle*.16,side);
  float y=fract(seed.y-t*(.00065+z*.0016+side*.0012));
  x+=(sin(t*.21+seed.w*35.)*.01+sin(t*.47+seed.y*19.)*.0024)*wind*speed;
  y+=cos(t*.18+seed.x*24.)*.006*speed;
  gl_Position=onScreen(vec2(x,y)*vec2(3840.,2160.));
  soft=smoothstep(.96,1.,z);
  gl_PointSize=(.85+z*2.2+soft*5.5)*pixel;
  float shaft=exp(-pow((x-(.72-y*.27))/.21,2.)),glass=exp(-pow((x-.68)/.22,2.)-pow((y-.4)/.5,2.));
  float fade=smoothstep(0.,.12,y)*(1.-smoothstep(.88,1.,y))*smoothstep(0.,.04,x)*(1.-smoothstep(.985,1.03,x));
  fade*=mix(1.,smoothstep(0.,.1,cycle)*(1.-smoothstep(.9,1.,cycle)),side);
  float turn=.64+.36*pow(.5+.5*sin(t*.48+seed.w*71.),2.);
  alpha=(.1+.75*shaft+.2*glass+side*.42)*fade*turn*(.16+z*.28)*(1.-soft*.46)*mix(.12,1.,day)*(1.+gold*.35)*dust;
}
