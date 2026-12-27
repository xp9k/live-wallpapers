// A bulb: a crisp heart, and only the little shine that a lens and frosty air give it.
in vec2 off;
flat in vec4 light;
flat in vec2 body;
flat in vec3 stuff;
out vec4 colour;
void main(){
  float d=length(off),r=body.x,x=d/r;
  if(body.y<.5){
    float solid=clamp(r+.5-d,0.,1.)*min(1.,r/.62);
    vec3 heart=light.rgb*2.8+dot(light.rgb,vec3(.3333))*vec3(.60,.48,.34);
    float rim=max(1.-x/(5.+storm*3.),0.);
    vec3 shine=light.rgb*(.19*exp(-x*x*.30)+.040*rim*rim*rim*(1.+3.*storm));
    colour=vec4(toScreen(heart)*solid+toScreen(shine)*(1.-solid),solid)*light.a;
    return;
  }
  // A glass bulb: the coloured glass takes the light of the filament, most in the middle; its cap is above.
  vec2 q=off/r;
  float solid=clamp((1.-length(q*vec2(1.08,1.)))*r+.5,0.,1.);
  float cap=clamp((.42-abs(q.x))*r+.5,0.,1.)*clamp((.28-abs(q.y+1.12))*r+.5,0.,1.);
  float z=sqrt(max(0.,1.-dot(q,q)));
  vec3 n=normalize(vec3(q.x,-q.y,z+.02));
  vec2 f=q*vec2(3.0,1.7)+vec2(0.,.12);
  float wire=exp(-dot(f,f)*1.5);                     // the filament behind the glass
  vec3 c=lit(stuff*.16,n,.8,.6,vec3(0.))+pow(max(0.,dot(normalize(toLamp+vec3(0.,0.,1.)),n)),60.)*lampTone*.7;
  c+=light.rgb*(.85+.55*z*z)+(light.rgb*3.4+dot(light.rgb,vec3(.3333))*vec3(1.5,1.2,.85))*wire;
  c+=vec3(.9,1.,1.1)*domeTone*.5*smoothstep(.30,.0,length(q-vec2(-.36,-.42)));      // the sky on the glass
  float rim=max(1.-x/4.2,0.);
  vec3 shine=light.rgb*(.17*exp(-x*x*.62)+.022*rim*rim*rim*(1.+4.*storm));
  vec3 brass=lit(vec3(.20,.15,.07),vec3(0.,.4,.9),.7,.5,vec3(0.))+light.rgb*.10;
  float all=max(solid,cap*(1.-solid));
  colour=vec4(mix(toScreen(brass)*cap,toScreen(c),solid)+toScreen(shine)*(1.-all),all)*light.a;
}
