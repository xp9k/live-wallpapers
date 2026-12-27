// Draws the moon once, a day after full: its dark seas, the bright rays of young craters and hundreds of
// small craters. The whole disc is lit, only the right edge is a little darker and shows its relief.
in vec2 at;
out vec4 colour;
uint mixed(uint v){v^=v>>16u;v*=0x7feb352du;v^=v>>15u;v*=0x846ca68bu;return v^v>>16u;}
float chance(uvec3 c){return float(mixed(c.x+mixed(c.y+mixed(c.z)))>>8u)/16777216.;}
float soft(vec2 p,uint k){vec2 i=floor(p),f=p-i,u=f*f*(3.-2.*f);uvec2 a=uvec2(ivec2(i)+4096);
  return mix(mix(chance(uvec3(a,k)),chance(uvec3(a+uvec2(1,0),k)),u.x),mix(chance(uvec3(a+uvec2(0,1),k)),chance(uvec3(a+uvec2(1,1),k)),u.x),u.y);}
float cloud(vec2 p,uint k){return soft(p,k)*.5+soft(p*2.1+3.7,k)*.26+soft(p*4.3+1.9,k)*.14+soft(p*8.9+5.1,k)*.10;}
// Craters of one size: relief from the lit wall and the shaded wall, and a fresh bright floor for a few.
vec2 pits(vec2 p,float many,uint k){
  vec2 q=p*many,s=vec2(0.);ivec2 c=ivec2(floor(q));
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    ivec2 o=c+ivec2(x,y);uvec2 a=uvec2(o+4096);
    vec2 r=vec2(o)+vec2(chance(uvec3(a,k)),chance(uvec3(a,k+1u)))-q;
    float w=.10+.30*chance(uvec3(a,k+2u))*chance(uvec3(a,k+3u)),l=length(r)/w;
    if(l<1.35){s.x+=(r.x/w)*smoothstep(1.35,.85,l)*smoothstep(.25,.9,l);s.y+=step(.86,chance(uvec3(a,k+4u)))*smoothstep(1.3,.6,l);}
  }
  return s;
}
void main(){
  vec2 p=(vec2(at.x,at.y)/size-.5)/.46;            // y down, the edge of the moon at 1
  float r2=dot(p,p),z=sqrt(max(0.,1.-r2));
  vec3 n=vec3(p,z);
  vec2 g=n.xy/(.42+.58*z);                          // craters get narrow at the edge
  // The seas: centre, radii, how dark.
  const vec4 sea[11]=vec4[11](vec4(-.30,-.42,.30,.27),vec4(.21,-.38,.17,.16),vec4(.38,-.13,.21,.18),vec4(.73,-.26,.10,.13),vec4(.66,.09,.12,.17),
    vec4(.46,.27,.09,.10),vec4(-.62,-.10,.21,.40),vec4(-.21,.34,.20,.15),vec4(-.52,.36,.12,.11),vec4(-.03,-.80,.36,.06),vec4(-.33,.10,.20,.16));
  vec2 b=p+(vec2(cloud(p*3.4,1u),cloud(p*3.4+9.,2u))-.5)*.30+(vec2(cloud(p*13.,5u),cloud(p*13.+9.,6u))-.5)*.07;
  float dark=0.;
  // They run into each other and end softly on one side, sharply on the other.
  for(int i=0;i<11;i++){vec2 q=(b-sea[i].xy)/(sea[i].zw*1.16);float l=length(q),e=.35+.45*cloud(p*4.+float(i),7u);dark+=(1.-dark)*smoothstep(1.10,1.10-e,l)*(i==9?.45:.62+.38*cloud(p*2.6+float(i)*3.,8u));}
  float stuff=mix(.86,.40,dark)*(.80+.40*cloud(p*11.,3u));
  stuff*=1.-.22*(cloud(p*5.+4.,4u)-.5);
  // Rays of three young craters.
  const vec3 young[3]=vec3[3](vec3(-.13,.68,1.),vec3(-.33,-.16,.42),vec3(-.60,-.14,.30));
  for(int i=0;i<3;i++){
    vec2 q=p-young[i].xy;float l=length(q),a=atan(q.y,q.x);
    float ray=pow(cloud(vec2(a*3.2+7.,l*1.5),uint(20+i)),2.)*2.6*exp(-l/(.55*young[i].z));
    stuff+=young[i].z*.26*ray*smoothstep(.02,.07,l)+.30*smoothstep(.045,.02,l);
  }
  vec2 k=pits(g,7.,40u)*.9+pits(g,15.,50u)*.8+pits(g,31.,60u)*.7+pits(g,58.,70u)*.5;
  stuff+=k.y*.07;
  vec3 s=normalize(vec3(-.30,-.06,.95));
  float sun=dot(n,s),rough=k.x*mix(.05,.34,smoothstep(.75,.05,sun))*(1.-dark*.6);
  float light=(.30+.70*smoothstep(-.05,.40,sun+rough*.5))*(.84+.16*sun)*(1.-rough*.35);
  colour=vec4(vec3(clamp(stuff*light,0.,1.)),1.);
}
