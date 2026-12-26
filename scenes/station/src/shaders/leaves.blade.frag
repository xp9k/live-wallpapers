in vec2 along;
in vec3 paint;
in vec2 kind;
out vec4 colour;
void main(){
  float f=along.x,s=along.y,body=kind.x*smoothstep(-.02,.22,f)*pow(max(0.,1.-f),.7),tint=s>0.?.9:1.04;   // one side is turned away
  if(kind.y>.5){
    body=kind.x*.5;
    tint=.9;
    if(f>.76){
      // The head: short bristles that point to the tip, a darker core.
      float h=(f-.76)/.24,most=kind.x*3.4,full=most*pow(max(0.,4.*h*(1.-h)),.55)*(1.1-.35*h);
      body=full*(.68+.36*fract(h*9.-abs(s)/most*1.1+step(0.,s)*.5));
      tint=abs(s)<full*.4?.95:1.12;
    }
  }
  float a=clamp((body-abs(s))*pixels+.5,0.,1.)*smoothstep(0.,.05,f);
  if(a<=.004)discard;
  colour=vec4(min(paint*tint,1.),1.)*a;
}
