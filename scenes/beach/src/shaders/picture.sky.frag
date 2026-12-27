uniform sampler2D moonMap,deckMap;
uniform vec4 deckPlace;
uniform vec2 night; // power of the stars, how much they twinkle
vec3 stars(vec3 d){
  // A dome of cells, each with one star. Few are bright: the power of the brightness is steep.
  vec2 q=vec2(atan(d.x,-d.z),asin(d.y))*62.;
  vec4 r=texelFetch(noiseMap,ivec2(floor(q)+128.)&255,0);
  vec2 v=fract(q)-.2-r.xy*.6;
  float wide=max(.0011,.5*pow(62./1836.*grainOf(),2.));
  float power=pow(r.b,16.)*3.4+pow(r.a,6.)*.05;
  float shimmer=1.-.35*(1.-d.y*3.)*night.y*sin(clock*round(300.+400.*r.g)*.01+40.*r.r);
  return mix(vec3(.65,.8,1.),vec3(1.,.82,.62),r.g)*exp(-dot(v,v)/wide)*(.0011/wide)*power*shimmer;
}
vec3 moonFace(vec3 d,float pixel,inout float open){
  const float size=.0083; // twice its true size, as one remembers it
  vec3 right=normalize(cross(vec3(0.,1.,0.),toMoon)),top=cross(toMoon,right);
  vec2 q=vec2(-dot(d,right),-dot(d,top))/size;
  float r=length(q),edge=pixel/size;
  float in_=(1.-smoothstep(1.-edge,1.+edge,r));
  if(in_<=0.)return vec3(0.);
  open*=1.-in_;
  // The full moon is as bright at its rim as in the middle. Of the other phases one sees the lit part.
  vec3 facing=-q.x*right-q.y*top-sqrt(max(0.,1.-r*r))*toMoon;
  return smoothstep(-.06,.2,dot(facing,moonLit))*in_*vec3(1.,.97,.9)*pow(texture(moonMap,q*.5+.5,-.5).r,1.7)*2.3*disc.y;
}
void main(){
  vec2 px=framePlace();
  float pixel=grainOf()/1836.;
  vec3 d=look(px);
  vec3 air=airAt(d),c=air;
  // Behind a closed deck nothing else is seen.
  vec4 grey=weather.x>0.?deckFrom(deckMap,vec2(gl_FragCoord.x/canvas.x,(1.-gl_FragCoord.y/canvas.y)/deckPlace.z)):vec4(0.,0.,0.,1.);
  if(grey.a<=0.){colour=vec4(develop(grey.rgb+glare(d))+dither(),1.);return;}
  float open=1.;
  vec3 beyond=vec3(0.);
  if(disc.y>0.)beyond+=moonFace(d,pixel,open);
  if(night.x>0.)beyond+=open*stars(d)*night.x*smoothstep(.0,.16,d.y);
  float a=acos(clamp(dot(d,toSun),-1.,1.));
  if(disc.x>0.)beyond+=lamp*(1.-smoothstep(.0052-pixel*.5,.0052+pixel,a))*26.;
  c+=beyond;
  float thin=cirrus(d);
  if(thin>0.){
    float ahead=dot(d,toLamp),cover=1.-exp(-1.1*thin);
    c=mix(c,lampAloft*(.30+1.1*haze(ahead))+sky*.9,cover*.5);
  }
  vec4 heaps=clouds(d,air,pixel);
  c=c*heaps.a+heaps.rgb;
  c=c*grey.a+grey.rgb;
  c+=glare(d);
  colour=vec4(develop(c)+dither(),1.);
}
