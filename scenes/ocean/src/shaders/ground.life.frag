varying vec3 at,facing;
varying vec4 body;
varying vec3 self;
uniform sampler2D stoneMap;
float dice(vec2 q){q=fract(q*vec2(.1031,.1127)+.13);q+=dot(q,q.yx+33.33);return fract((q.x+q.y)*q.x*7.1);}
// Distance to the nearest of scattered points and its number.
vec2 dots(vec2 q){
  vec2 i=floor(q);float near=9.,who=0.;
  for(int k=0;k<9;k++){
    vec2 c=i+vec2(k%3-1,k/3-1);float h=dice(c),d=length(c+.2+.6*vec2(h,fract(h*17.3))-q);
    if(d<near){near=d;who=h;}
  }
  return vec2(near,who);
}
void main(){
  vec3 n=normalize(facing)*(gl_FrontFacing?1.:-1.),albedo,g=vec3(0.);
  float what=floor(body.y+.5),shade=body.x,thin=0.,shine=0.,s=length(at-cameraPosition),foot=smoothstep(0.,.7,self.z);
  vec3 w=abs(n);
  vec4 skin=texture2D(stoneMap,(w.y>w.x&&w.y>w.z?at.xz:w.x>w.z?at.zy:at.xy)*3.1+self.y*7.);
  if(what<.5){
    // Broken coral: bleached, grown over with turf, or with a pink crust.
    float pores=smoothstep(.62,.3,skin.z);
    vec3 old=self.x<.4?vec3(.5,.46,.38):self.x<.72?vec3(.3,.275,.2):self.x<.86?vec3(.21,.2,.12):vec3(.4,.25,.25);
    albedo=mix(old,self.x>.86?vec3(.34,.17,.19):vec3(.22,.205,.13),smoothstep(.45,.62,skin.w+.12*n.y))*(1.-.5*pores);
    // Sand lies on it.
    albedo=mix(albedo,vec3(.56,.51,.42),.6*smoothstep(.75,1.,n.y)*smoothstep(.55,.4,skin.w));
  }else if(what<1.5){
    float rows=.5+.5*sin(body.w*38.+3.*skin.w);
    albedo=mix(vec3(.62,.55,.46),mix(vec3(.42,.22,.12),vec3(.5,.36,.3),self.y),smoothstep(.4,.8,rows*skin.w*1.7));
    shine=.25;
  }else if(what<2.5)albedo=vec3(.022,.018,.028);
  else if(what<3.5)albedo=mix(vec3(.02,.016,.024),vec3(.05,.045,.06),body.z);
  else if(what<5.5){
    // Starfish: small grains in rows, paler below.
    vec2 q=dots(vec2(body.z*14.,body.w*(what<4.5?34.:20.)));
    vec3 c=what<4.5?mix(vec3(.035,.1,.36),vec3(.07,.2,.46),q.y):mix(vec3(.5,.13,.03),vec3(.62,.27,.07),q.y);
    albedo=mix(c*1.25,c*.7,smoothstep(.15,.55,q.x));
    shine=.1;
  }else if(what<6.5){
    // Shell of the clam, overgrown.
    float up=body.w;
    albedo=mix(vec3(.24,.22,.15),vec3(.55,.51,.43),smoothstep(.8,1.,up))*(.6+.7*skin.z);
    albedo=mix(albedo,vec3(.36,.18,.2),smoothstep(.5,.58,skin.w)*smoothstep(1.,.7,up)*.8);
  }else if(what<7.5){
    // The mantle: bright colours with dark winding lines and rows of spots along its edge.
    float k=abs(body.w*2.-1.),warm=step(.5,self.x);
    vec2 q=dots(vec2(body.z*46.,k*9.)),r=dots(vec2(body.z*90.+3.,k*17.));
    float line=sin(k*26.+2.6*sin(body.z*31.)+5.*skin.w);
    vec3 deep=mix(vec3(.02,.09,.2),vec3(.12,.075,.035),warm),bright=mix(vec3(.05,.42,.5),vec3(.42,.34,.09),warm),rim=mix(vec3(.07,.13,.5),vec3(.1,.36,.33),warm);
    albedo=mix(deep,bright,smoothstep(-.1,.8,line)*.75);
    albedo=mix(albedo,bright*1.25,smoothstep(.3,.12,r.x)*.6);
    albedo=mix(albedo,rim,smoothstep(.7,.95,k));
    albedo=mix(albedo,vec3(.015,.02,.035),smoothstep(.34,.2,q.x)*smoothstep(.62,.85,k)*.9);
    // The slit in the middle is dark.
    albedo*=mix(.25,1.,smoothstep(.02,.16,abs(k-.02)));
    thin=.3;shine=.2;
  }else{
    // Sea cucumber: eyed spots on pale brown, sand on its back.
    vec2 q=dots(vec2(body.z*7.,body.w*17.));
    float back=smoothstep(-.3,.5,n.y),ring=smoothstep(.36,.3,q.x);
    albedo=mix(vec3(.46,.38,.27),vec3(.24,.15,.09),back*.75);
    albedo=mix(albedo,vec3(.52,.42,.27),ring*back);
    albedo=mix(albedo,vec3(.06,.035,.025),smoothstep(.2,.14,q.x)*back);
    albedo=mix(albedo,vec3(.56,.51,.42),.5*smoothstep(.6,.42,skin.w)*back);
  }
  if(what<1.5||what>5.5){
    vec2 t=skin.xy-.5;
    g=(w.y>w.x&&w.y>w.z?vec3(t.x,0.,t.y):w.x>w.z?vec3(0.,t.y,t.x):vec3(t,0.))*(what<.5||what>5.5&&what<6.5?3.:1.)*smoothstep(9.,3.,s);
    n=normalize(n-(g-dot(g,n)*n));
  }
  shade*=mix(.35,1.,foot);
  float d=dot(n,toLight);
  vec3 beam=lampLight(at,normalize(facing)*(gl_FrontFacing?1.:-1.)),around_=aroundLight(at,n);
  vec3 c=albedo*(beam*(max(d,0.)+thin*(.35*max(-d,0.)+.15))*(.4+.6*shade)+around_*shade);
  // Wet skin: a soft gloss.
  vec3 h=normalize(toLight+normalize(cameraPosition-at));
  c+=shine*beam*pow(max(dot(n,h),0.),24.)*.35;
  gl_FragColor=vec4(veil(c,at),1.);
}
