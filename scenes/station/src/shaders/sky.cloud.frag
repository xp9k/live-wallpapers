// One painted cloud in the light of the hour. The sheet has its edge (distance), density, and tones as
// they are painted at 14:00; the sides tell where its surface looks, for a light from elsewhere.
in vec2 at,here;
flat in vec4 box,what;
flat in vec2 beam;
out vec4 colour;
uniform sampler2D heaps,sides,grain;
uniform vec3 lit,body,shade,rim,low,glare;
uniform vec4 lampAt;     // pixel of the sun or the moon, how far it stands behind the clouds, how gold it is
uniform vec4 sunny;      // see sky.frag
uniform float across;
void main(){
  float t=breeze.y,scale=what.w;
  vec2 own=here*box.zw;                       // in shares of the sheet
  vec2 texel=1./vec2(textureSize(heaps,0)),p=own/texel/3.;     // in pixels of the drawing
  // It boils: slow hills of noise and swelling balls. Two states half a turn apart, one dab after the
  // other changes from the one to the other.
  vec4 slow=texture(grain,p*.0065+vec2(what.z,t*.003183)),quick=texture(grain,p*.021+vec2(t*.004775,what.z));
  vec2 bend=(slow.rg-.5)*3.6+(quick.ba-.5)*1.5;
  vec2 swell=textureLod(sides,box.xy+own,3.5).rg*2.-1.;
  float turn=fract(t*.0286479+what.z),other=fract(turn+.5),w=1.-abs(2.*turn-1.);
  vec2 limit=box.xy+box.zw-texel,uvA=clamp(box.xy+own+(bend-swell*(turn-.5)*6.)*3.*texel,box.xy+texel,limit),uvB=clamp(box.xy+own+(bend-swell*(other-.5)*6.)*3.*texel,box.xy+texel,limit);
  vec4 A=texture(heaps,uvA),B=texture(heaps,uvB);
  vec2 dabs=texture(grain,p*.028+what.z).rg;
  float pick=smoothstep(-.05,.05,w*1.1-.05-smoothstep(.2,.8,dabs.r));
  vec2 inside=mix(B.gb,A.gb,pick);
  float d=(mix(B.r,A.r,w)*2.-1.)*across;       // to its edge, in its own pixels
  // Clouds that come or go well up from their base, or sink into it.
  if(what.y<1.)d=min(d,(what.y*1.2-1.+here.y)*box.w/texel.y/3.+(slow.b-.5)*34.*min(1.,(1.-what.y)*5.));
  float cover=clamp(d*scale*pixels+.5,0.,1.);
  if(cover<=0.)discard;
  float dense=inside.r,tone=inside.g;
  vec2 side=mix(texture(sides,uvB).rg,texture(sides,uvA).rg,pick)*2.-1.;

  // The painted light comes from the upper left. In the evening and at night the lamp stands behind.
  vec2 way=lampAt.xy-at;
  float far=length(way),toward=dot(side,way/max(far,1.));
  float back=lampAt.z,close=exp(-far/150.);
  // The painted dabs stay as they are; the broad side of the cloud that looks to the lamp gets lighter,
  // the other one darker. In front of the lamp itself only the rim shines.
  vec2 broad=textureLod(sides,box.xy+own,5.).rg*2.-1.;
  // The broad light lies in a few flat steps with a brushed border.
  float slope=dot(broad,beam)*3.+(dabs.r-.5)*.45+(slow.b-.5)*.3,f=fract(slope);
  slope=mix(slope,floor(slope)+smoothstep(.30,.70,f),.55)/3.;
  // Fine lines in the brightest paint, invisible at noon, are evened out.
  float turned=(tone-.6*max(tone-.74,0.)-.44)*.95+slope*.85*smoothstep(30.,130.,far);
  turned=.40+turned-.16*exp(-far/90.);
  tone=mix(tone,clamp(turned,.04,1.),back);
  vec3 c=tone<.5?mix(shade,body,tone*2.):mix(body,lit,tone*2.-1.);
  // Where it is thin the light shines through, most of all near the lamp.
  float thin=1.-smoothstep(0.,1.,dense)*smoothstep(-.5,5.5,d);
  float rimlight=clamp((.5+3.2*dabs.g*smoothstep(-.1,.8,toward)-d*scale)*pixels*.5+.5,0.,1.)*smoothstep(-.05,.25,toward);
  c=mix(c,lit*(1.12+.5*close),back*rimlight*(.62+.38*close));
  c+=back*lit*thin*close*.55;
  c=mix(c,glare,back*lampAt.w*close*(.30+.45*thin));
  // The air in front of the far ones.
  c=mix(c,mix(low,rim,.72),what.x);
  // Dense paint ends sharply, thin paint runs out under the brush.
  float a=cover*clamp(dense*1.16,0.,1.)*mix(smoothstep(-.4,4.,d),1.,smoothstep(.5,.85,dense));
  // The sun burns its own hole.
  a*=1.-sunny.z*(1.-smoothstep(10.,33.,length((at-sunny.xy)*vec2(1.,1.12))))*.86;
  colour=vec4(toScreen(c),1.)*a;
}
