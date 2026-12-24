vec2 across=max(vec2(1.),(abs(dFdx(st))+abs(dFdy(st)))/texel);
float worn=coat_.x,soft=.012*max(1.,min(across.x,across.y));
vec4 mark=texture2D(film,st);
float cover,under,spare,other;
float level=height(mark,worn,soft,under,cover);
vec2 swell=vec2(height(texture2D(film,st+vec2(across.x*texel.x,0.)),worn,soft,spare,other),
  height(texture2D(film,st+vec2(0.,across.y*texel.y)),worn,soft,spare,other))-level;
swell/=across*.5;
swell/=1.+1.2*length(swell);
vec4 blur=texture2D(film,st,3.);
float around=smoothstep(worn-.12,worn+.12,blur.r);
// Whole paint has fine cracks, worn paint deep ones.
float crack=smoothstep(.72,.98,mark.b)*mix(.3,1.,smoothstep(0.,.025,worn)),dust=min(mark.b,.7);
// Light reaches neither the bottom of a crack nor the foot of a thick coat.
float sheltered=coat_.y*mix(mix(1.,.55,around),1.-.7*crack,cover);
// Neither does the sun reach the bottom of a crack or of an old wound.
float deep=mix(smoothstep(.6,.95,worn),crack,cover);
{
  float age=min(.7,blur.b);
  vec3 last=mix(vec3(.41,.50,.31),vec3(.62,.55,.28),clamp(coat_.w+(age-.3)*1.5,0.,1.))*(.72+.5*coat_.z);
  vec3 coat=mix(vec3(.27,.285,.19),last,under);
  float soil=clamp((dust-.25)*2.+(age-.32)*.8+1.1*(1.-coat_.y)*(.3+dust),0.,1.);
  coat*=mix(vec3(1.06),vec3(.36,.27,.155),soil*(1.25-.75*coat_.z));
  vec3 wood=mix(vec3(.030,.021,.013),vec3(.165,.115,.072),mark.a*mark.a*1.35)*mix(1.15,.6,age)*(1.-.8*deep); // an old wound is deep and black with dirt
  coat=mix(coat,vec3(.040,.027,.016),crack*.92);
  diffuseColor.rgb=mix(wood,coat,cover);
}
