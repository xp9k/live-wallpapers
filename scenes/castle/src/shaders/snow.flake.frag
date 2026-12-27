// FAR: only dots, for what is behind the fir.
#ifndef FAR
uniform sampler2D snowCrystals;    // sixteen forms: ice, its ribs
flat in vec4 seat[5];
flat in vec4 turn[5];
#endif
flat in vec4 body;
flat in vec4 tone;
flat in vec2 along;
flat in vec4 edge;
in vec2 at;
out vec4 colour;
void main(){
  // The shape is drawn along its streak.
  float run=dot(at,along);
  vec2 q=at-along*clamp(run,-body.y,body.y);
  float d=length(q),shade=1.,a;
#ifndef FAR
  if(body.z==1.){
    float open=1.,light=0.,sum=1e-3;
    vec2 m=q/body.x;
    for(int i=0;i<5;i++){
      vec2 o=m-seat[i].xy,u=vec2(dot(o,turn[i].xy),dot(o,turn[i].zw));
      float n=seat[i].z,inside=step(max(abs(u.x),abs(u.y)),1.)*step(n,15.5);
      vec2 ice=texture(snowCrystals,(vec2(mod(n,4.),floor(n*.25))+.5+u*.5)*.25).rg;
      float one=min(1.,ice.r*1.7)*.86*inside;
      light+=open*one*seat[i].w*(.88+.22*ice.g);sum+=open*one;
      open*=1.-one;
    }
    a=1.-open;
    shade=light/sum;
    // What flies fast is smeared to a plain streak.
    float e=max(.65/(pixels*body.x),.10),plain=.86*(1.-smoothstep(.62-e,.62+e,length(m)));
    a=mix(a,plain,body.w);shade=mix(shade,1.,body.w);
  }else if(body.z==2.){
    float r=body.x*(.86+.10*sin(2.*atan(q.y,q.x+1e-4)+edge.x)),e=max(.7/pixels,r*.16);
    a=1.-smoothstep(r-e,r+e,d);
    shade=1.02-.16*smoothstep(-.4,1.,q.y/r);
  }else
#endif
  {
    float e=max(.65/pixels,body.x*.30),c=d>0.?atan(q.y,q.x):0.;
    float r=body.x*(1.+edge.w*(sin(2.*c+edge.x)+.7*sin(3.*c+edge.y)+.4*sin(5.*c+edge.z)));
    a=1.-smoothstep(r-e,r+e,d);
  }
  // A streak is thinner at its ends, the shutter opens and closes.
  if(body.y>0.)a*=1.-.85*smoothstep(.55,1.,abs(run)/(body.y+body.x))*min(1.,body.y/body.x);
  a*=tone.a;
  // Snow lets light through: before a lit window at night it is a pale speck and never black.
  colour=vec4(toScreen(tone.rgb*shade),1.-.5*max(phase.w,.8*phase.z))*a;
}
