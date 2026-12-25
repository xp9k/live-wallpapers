// The skin of soft corals, anemones, sponges and feather stars, by KIND.
uniform sampler2D grainMap;
varying vec3 at,facing,tint,pale;
varying vec4 part,skin;
#ifdef POINTS
centroid varying vec3 lightOn,lightRim;
#endif
void main(){
  vec3 view=normalize(cameraPosition-at),n=normalize(facing);
  float reach=part.x,tip=part.y,thin=part.w>.5?THIN.y:THIN.x,fuzz=.25;
  vec3 albedo=tint,down=pale;
#if KIND==1||KIND==4||KIND==7
  // Arms and hairs are seen from both sides.
  if(part.w>.5&&dot(n,view)<0.)n=-n;
#endif
#if KIND==0
  // Red bark with rows of small polyps that stand out like a down.
  vec4 g=texture2D(grainMap,skin.xy);
  float dot_=smoothstep(.25,.8,g.r);
  albedo=mix(tint*(.62+.3*g.b),mix(tint,pale,.55),dot_*(.3+.5*tip));
  albedo=mix(albedo,pale,.22*tip);
  n=normalize(n+.35*(g.a-.5)*view);
  fuzz=.32+.4*tip;
#elif KIND==1
  if(part.w>.5){
    // Polyps: a dark heart, arms that pale towards their ends.
    albedo=tint*(.75+.5*part.z);
    albedo=mix(albedo*vec3(.78,.62,.66),mix(albedo,pale,.42),smoothstep(.05,.95,tip));
    fuzz=.18;
  }else{
    // Watery flesh with white needles in it.
    vec4 g=texture2D(grainMap,skin.xy);
    float needles=smoothstep(.2,.7,g.g);
    albedo=mix(mix(pale,tint,.2+.35*tip+.25*g.b)*(.52+.2*g.b),vec3(.88,.82,.78),.75*needles);
    float edge=1.-abs(dot(n,view));
    albedo=mix(albedo,mix(pale,tint,.45),.5*edge*edge);
    fuzz=.22;
  }
#elif KIND==2
  vec4 g=texture2D(grainMap,skin.xy);
  albedo=mix(tint*(.7+.4*g.b),pale,smoothstep(.2,.7,g.r)*.75);
  albedo=mix(albedo,pale,.3*tip);
  fuzz=.5;
#elif KIND==3
  if(part.w>.5){
    float s=reach;
    vec4 g=texture2D(grainMap,skin.xy);
    albedo=mix(tint*(.6+.35*s),pale,smoothstep(.35,.95,tip)*.85+.12*s)*(.88+.24*g.b)*(.85+.3*part.z);
    fuzz=.2;
  }else{
    vec4 g=texture2D(grainMap,skin.xy);
    // The mouth disc is brown, the column below its rim often red or violet.
    albedo=mix(tint*.55,mix(vec3(.3,.07,.12),vec3(.22,.1,.32),step(.5,skin.w)),smoothstep(.5,.62,skin.y))*(.7+.5*g.b);
    fuzz=.1;
  }
#elif KIND==4
  if(part.w>.5){
    albedo=mix(tint*.9,pale,.3+.7*tip)*(.85+.3*part.z);
    fuzz=.2;
  }else{
    vec4 g=texture2D(grainMap,skin.xy);
    float pore=smoothstep(.35,.8,g.r);
    // Drawn-in polyps give the cap its dotted look; the stalk is bare and creased.
    albedo=mix(tint*mix(.62,.85,g.b)*(.9+.2*g.a),mix(tint,pale,.45),pore*tip*.55);
    n=normalize(n+.4*(pore*tip-.3)*view);
    fuzz=.32*tip;
  }
#elif KIND==5
  vec4 g=texture2D(grainMap,skin.xy),f=texture2D(grainMap,skin.xy*2.3+.3);
  float pit=smoothstep(.55,1.,f.r)*(.5+.5*g.b);
  albedo=mix(tint*(.55+.45*g.b),pale,smoothstep(.6,1.,tip)*.5*(.4+1.2*g.a)*(.4+g.b));
  albedo*=1.-.45*pit;
  // Silt and turf settle in the furrows.
  albedo=mix(albedo,vec3(.2,.19,.12),.45*smoothstep(.45,.05,tip)*g.b);
  n=normalize(n+.6*(g.a+f.a-1.)*view);
  fuzz=.12;
#elif KIND==6
  vec4 g=texture2D(grainMap,skin.xy);
  float pore=smoothstep(.5,.95,g.r);
  albedo=mix(tint*(.7+.5*g.b),pale,.75*tip)*(1.-.4*pore);
  n=normalize(n+.45*(g.a-.5-.4*pore)*view);
  fuzz=.2;
#elif KIND==7
  // Dark arms with paler rings, the hairs lighter at their ends.
  float ring=smoothstep(.35,.65,.5+.5*sin(reach*(16.+9.*skin.w)+part.z*3.));
  albedo=mix(tint*.8,pale,(part.w>.5?.25+.5*tip:.15)*ring+.12);
  fuzz=.15;
#endif
#ifdef POINTS
  vec3 light_=max(lightOn,0.),rim=max(lightRim,0.);
#else
  vec3 light_,rim;
  softLight(at,n,thin,skin.z,light_,rim);
#endif
  float edge_=1.-abs(dot(n,view));
  // The down of polyps catches light along the outline.
  gl_FragColor=vec4(veil(albedo*light_+down*fuzz*edge_*edge_*edge_*rim,at),1.);
}
