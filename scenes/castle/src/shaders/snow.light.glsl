// Light on snow that is in the air. It is white and has no colour of its own.
uniform vec4 lampAt[LAMPS];   // lanterns and windows: place in metres, reach
uniform vec4 lampOf[LAMPS];   // their straight light close by
uniform vec4 lanterns[STRINGS];   // the lanterns that swing, from lights.js: place, strength
uniform vec4 firTone[4];      // light of the four strings of the fir, 0
// Point of the picture and distance -> metres of layout.js.
vec3 spot(vec2 p,float far){return vec3((p.x-640.)*far/820.,2.3-(p.y-492.)*far/820.,-far);}
// Ice throws most of the light on in the way it came: a flake shines before a lamp and is dull beside it.
// ahead 0: as white air, that scatters many times.
float phaseOf(float c,float ahead){
  c=max(c,0.);float c4=c*c*c*c;
  return mix(1.,.62+1.1*c4+3.4*c4*c4*c4*c4,ahead);
}
vec3 lamplight(vec3 at,vec3 ray,float ahead){
  vec3 sum=vec3(0.);
  for(int i=0;i<LAMPS;i++){
    vec3 way=lampAt[i].xyz-at;
    float e=dot(way,way),near=1./(1.+e/(lampAt[i].w*lampAt[i].w));
    sum+=lampOf[i].rgb*near*near*phaseOf(dot(way,ray)*inversesqrt(e+.01),ahead);
  }
  for(int i=0;i<STRINGS;i++){
    vec3 way=lanterns[i].xyz-at;
    float e=dot(way,way);
    sum+=vec3(1.,.60,.25)*lanterns[i].w*mix(.20,.46,ahead)/(.30+e)*max(0.,1.-e/60.)*phaseOf(dot(way,ray)*inversesqrt(e+.01),ahead);
  }
  sum*=warm;
  // Close to the fir the colours of its own lights.
  vec2 o=at.xz-vec2(-6.5,-24.);
  float r=length(o),free=max(0.,r-4.6*clamp(1.-(at.y-1.2)/13.8,0.,1.))+max(0.,at.y-15.);
  if(free<9.){
    float turn=atan(o.y,o.x)+at.y*.9;
    vec4 part=.25+.18*sin(turn+vec4(0.,1.571,3.142,4.712));
    sum+=(firTone[0].rgb*part.x+firTone[1].rgb*part.y+firTone[2].rgb*part.z+firTone[3].rgb*part.w)*mix(.42,.85,ahead)/(1.+free*free*.55);
  }
  return sum;
}
vec3 snowlight(vec3 at,float ahead){
  vec3 ray=normalize(at-vec3(0.,2.3,0.));
  float through=max(0.,dot(ray,toLamp));
  through*=through;through*=through;
  float close=through*through;close*=close;
  // By night the eye follows the lamps: away from them a flake is hardly brighter than the sky.
  float dark=1.-ahead*(.80*phase.w+.42*phase.z);
  return mix(1.12,1.85,smoothstep(.4,1.,storm)*ahead)*dark*(.78*domeTone+.40*snowTone+.5*sideTone+lampTone*(.24+.5*through+1.3*close*close*ahead))+mix(.9,1.6,ahead)*lamplight(at,ray,ahead);
}
vec3 snowlight(vec3 at){return snowlight(at,0.);}
