uniform sampler2D leafMap,coverMap;
in vec2 at;
flat in int layer;
in vec4 move;
float part(vec2 p,int k){return textureLod(coverMap,(vec2(float(k%4),float(k/4))*vec2(240.,304.)+clamp((p-vec2(1760.,0.))*.25,vec2(1.),vec2(239.,303.))+vec2(0.,1216.))/vec2(960.,2128.),0.).r;}
void main(){
  vec2 arm=at-vec2(2318.,505.);
  float far=length(arm);
  vec2 p=at;
  if(layer<10){
    // Leaflets lag behind and tremble across their length, most at the tips.
    float run=dot(arm,vec2(.031,.043))+move.w;
    float loose=move.z*smoothstep(90.,430.,far);
    p+=vec2(1.7,1.1)*loose*(sin(run*1.7-clock*5.31)*.6+sin(run*3.1-clock*8.17)*.4);
  }
  // The photo ends inside the longest fronds. Where they swing in, their leaflets go on as in a mirror.
  float beyond=p.x;
  p.x=2720.-abs(2720.-p.x);
  vec2 uv=(p-vec2(1760.,0.))/vec2(960.,1216.);
  float cover=texture(coverMap,vec2(uv.x,min(uv.y,.998)*(1216./2128.)),-.6).r*part(p,layer)*(1.-smoothstep(2735.,2775.,beyond));
  // The bark ends among the roots, which belong to the sand.
  if(layer==10)cover*=(1.-smoothstep(1206.,1216.,at.y));
#ifdef SHADE
  colour=vec4(cover);
#else
  if(cover<.004)discard;
  vec3 leaf=pow(texture(leafMap,uv,-.6).rgb,vec3(2.2));
  float wood=part(p,11);
  // The photo was taken in warm light: this is the leaf without it.
  vec3 green=vec3(mix(leaf.r,min(leaf.r,leaf.g*.62),.72),leaf.g,leaf.b);
  green.g=mix(green.g,max(leaf.g,leaf.r*.62),.6);
  vec3 albedo=mix(green*vec3(.95,1.32,1.75),leaf*vec3(1.25,1.38,1.55),wood);
  vec3 d=look(framePlace());
  float ahead=max(0.,dot(d,toLamp)),shade=veil(),up=max(0.,toLamp.y),front=max(0.,toLamp.z);
  float inner=smoothstep(40.,330.,far);
  vec3 light=sky*(.85+.4*inner)+low*.32;
  // The lamp behind the viewer lights the side that is seen. The warm light of the photo is still in
  // the bark: there it would turn red.
  albedo=mix(albedo,dot(albedo,vec3(.2126,.7152,.0722))*vec3(1.22,.98,.74),.65*wood*max(front,.85*weather.x));
  albedo=mix(albedo,vec3(dot(albedo,vec3(.2126,.7152,.0722))),.28*weather.x*(1.-wood));
  light+=lamp*shade*mix(.05+(.80*up+.42*front)*inner,.05+.42*up+.5*front,wood);
  // Rain soaks the bark. Wet leaves are darker and mirror the grey sky.
  albedo*=mix(1.,mix(.80,.60,wood),weather.w);
  light+=flashLight(vec3(0.,0.,1.));
  vec3 c=albedo*light+sky*weather.x*(.022+.035*weather.w)*(1.-wood)*(.3+.7*inner)*smoothstep(.02,.25,leaf.g);
  // Blades let the sun through: against the light they glow yellow-green.
  float edge=1.-textureLod(coverMap,vec2(uv.x,min(uv.y,.99)*(1216./2128.)),2.5).r;
  c+=(1.-wood)*albedo*vec3(1.25,1.4,.5)*lamp*shade*(.05+.10*up+.7*pow(ahead,24.))*(.25+.75*inner);
  // Light creeps around thin things that stand before the lamp.
  c+=mix(vec3(.30,.26,.10),vec3(.20),wood)*lamp*shade*edge*edge*.9*pow(ahead,5.)*mix(1.,.3,up);
  c+=glare(d)*.75;
  colour=vec4(develop(c),1.)*cover;
#endif
}
