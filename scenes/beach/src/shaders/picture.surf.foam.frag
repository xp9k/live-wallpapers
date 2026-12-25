// Foam is born where a front breaks, moves with the water and dies slowly. x: cover, y: freshness,
// z: wetness of the sand, w: film of water left on it.
layout(location=0) out vec4 foam;
layout(location=1) out vec4 flow; // how far two patterns have drifted since they were laid down
void main(){
  ivec2 c=ivec2(gl_FragCoord.xy);
  float dt=surfTime.y;
  vec4 own=waterAt(c),l=waterAt(c-ivec2(1,0)),r=waterAt(c+ivec2(1,0)),n=waterAt(c-ivec2(0,1)),f=waterAt(c+ivec2(0,1));
  vec2 v=speedOf(own.xyz),at=gl_FragCoord.xy-v*dt/surfCell,size=vec2(textureSize(surfWater,0));
  foam=texture(surfFoam,at/size);
  flow=(texture(surfFlow,at/size)+(v*dt).xyxy)*surfAnew.xxyy;
  float h=own.x,here=h+groundAt(c);
  float rise=((f.x+groundAt(c+ivec2(0,1)))-(n.x+groundAt(c-ivec2(0,1))))/(2.*surfCell.y);
  float squeeze=(speedOf(n.xyz).y-speedOf(f.xyz).y)/(2.*surfCell.y)+(speedOf(l.xyz).x-speedOf(r.xyz).x)/(2.*surfCell.x);
  float roll=smoothstep(.8,2.3,squeeze)*smoothstep(.09,.22,rise)*smoothstep(.012,.07,h);
  roll=max(roll,.55*smoothstep(1.3,2.6,squeeze)*smoothstep(.004,.02,h));
  foam.y=max(foam.y*exp(-dt/.55),roll);
  foam.x+=dt*9.*roll*(1.-foam.x);
  // Thick foam falls apart soon, the lace that it leaves lasts longer.
  foam.x*=exp(-dt/(h>.004?mix(8.,1.7,smoothstep(.40,.85,foam.x)):3.));
  foam.z=h>.004?min(1.,foam.z+dt*5.):foam.z*exp(-dt/24.);
  foam.w=h>.007?1.:foam.w*exp(-dt/2.1);
}
