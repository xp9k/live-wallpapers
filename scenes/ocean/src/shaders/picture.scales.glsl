varying vec3 skin,location;
varying vec2 coord;
varying float organ,hue;
uniform sampler2D flux;
vec3 pigment(){
  float x=skin.x,y=skin.y;
  vec3 c;
  if(SPECIES==0){
    c=mix(vec3(1.,.465,.004),vec3(1.,.68,.016),smoothstep(-.2,.26,y));
    float bars=abs(sin((x+.31*abs(y+.04)+.27*y)*88.));
    c*=1.-.61*(1.-smoothstep(.06,.41,bars))*(1.-smoothstep(.1,.22,abs(x)))*(1.-smoothstep(.118,.23,abs(y)));
    c=mix(c,vec3(.86,.95,1.),smoothstep(.19,.27,x-y*.38));
    c=mix(c,vec3(.006,.019,.027),1.-smoothstep(.041,.052,abs(x-.318+y*.27+y*y*.61)));
    if(organ==1.) c*=mix(1.,.065,smoothstep(.72,.79,coord.x));
  } else if(SPECIES==1){
    c=mix(vec3(1.,.49,.032),vec3(.91,.061,.014),smoothstep(-.109,.056,y));
    c+=vec3(.08,.096,.033)*smoothstep(.067,.135,y);
    if(organ==1.) c=vec3(1.,.37,.015);
  } else if(SPECIES==2){
    c=mix(vec3(.64,.84,.9),vec3(.04,.18,.21),smoothstep(-.04,.055,y));
    c+=vec3(.34)*exp(-abs(y+.009)*145.);
  } else {
    c=mix(vec3(.027,.68,.99),vec3(.002,.047,.45),smoothstep(-.14,.134,y));
    if(organ==1.) c=vec3(.98,.61,.019);
  }
  if(organ<.5){
    vec2 grid=vec2(x*56.,y*65.);
    grid.x+=.5*mod(floor(grid.y),2.);
    float tile=length(fract(grid)-.5);
    c*=.975+.063*smoothstep(.23,.52,tile);
    c*=1.-.24*exp(-abs(x-.218-1.6*y*y)*220.);
    c*=1.-.73*smoothstep(.36,.43,x)*(1.-smoothstep(.001,.006,abs(y+(SPECIES==0?.064:.006))));
  } else if(organ>3.5){
    float iris=sin(coord.x*3.14159);
    c=mix(vec3(.002,.004,.009),vec3(.87,.55,.13),smoothstep(.57,.71,iris));
    c*=1.-.87*smoothstep(.83,.94,iris);
    c+=vec3(1.)*(1.-smoothstep(.06,.19,length(iris*vec2(cos(coord.y*6.28),sin(coord.y*6.28))-vec2(-.22,.29))));
  } else {
    c*=.79+.18*sin((organ==2.?coord.x:coord.y)*93.);
    c=mix(c,vec3(.16,.42,.49),organ==3.?.35:.12);
  }
  return c*vec3(hue,1.,2.-hue);
}
vec3 submerged(vec3 color){
  float d=-location.z;
  float f=texture2D(flux,(location.xz+location.y*vec2(.31,.76))*.25).r;
  color*=.92+1.32*f;
  if(SPECIES==2 && organ<.5){
    float shine=exp(-abs(skin.y-.048+skin.x*skin.x*.32)*107.);
    color+=vec3(.69,1.31,1.84)*shine*(.68+f*3.);
    color+=vec3(.015,.105,.14);
  }
  if(SPECIES==3) color+=vec3(.01,.28,.52)*smoothstep(.01,.112,skin.y);
  color+=vec3(.38,.57,.6)*smoothstep(.36,.85,f);
  vec3 attenuation=exp(-max(0.,d-1.55)*vec3(.136,.071,.047));
  return mix(vec3(.003,.166,.296),color,attenuation);
}
