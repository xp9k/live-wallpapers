// The cloth between the simulated threads: a smooth cubic surface over 4 x 4 of their knots.
attribute float cell;
uniform highp sampler2D knots;   // place in the room; in the second half shares of window, room, sight, sun
uniform vec4 size;               // threads across and down, width and length in metres
varying vec2 cloth;              // metres across and down
varying vec3 across,down;
varying vec3 front,back;         // light on both sides
varying vec4 tilt;               // and how it grows when a side turns across or down
varying float straight;          // light that comes through from where the eye looks
varying float sun;               // share of it that the other folds let through
vec3 spot;
vec4 share;
vec4 spline(float t){
  float r=1.-t;
  return vec4(r*r*r,((3.*t-6.)*t)*t+4.,((3.*r-6.)*r)*r+4.,t*t*t)/6.;
}
vec4 slope(float t){
  float r=1.-t;
  return vec4(-r*r,(3.*t-4.)*t,(4.-3.*r)*r,t*t)*.5;
}
void sew(vec2 at){
  ivec2 last=ivec2(size.xy)-1,corner=ivec2(int(cell)%last.x,int(cell)/last.x);
  vec4 x=spline(at.x),y=spline(at.y),dx=slope(at.x),dy=slope(at.y);
  spot=across=down=vec3(0.);share=vec4(0.);
  for(int j=0;j<4;j++){
    vec3 row=vec3(0.),lean=vec3(0.);
    vec4 glow=vec4(0.);
    for(int i=0;i<4;i++){
      ivec2 at=clamp(corner+ivec2(i,j)-1,ivec2(0),last);
      vec3 knot=texelFetch(knots,at,0).xyz;
      row+=knot*x[i];lean+=knot*dx[i];
      glow+=texelFetch(knots,at+ivec2(0,size.y),0)*x[i];
    }
    spot+=row*y[j];share+=glow*y[j];across+=lean*y[j];down+=row*dy[j];
  }
  cloth=(vec2(corner)+at)/(size.xy-1.)*size.zw;
}
#ifdef STANDARD
// The light of surface.js after its way past the other folds. By day the last share of the left
// curtain is that of the sunny reveal, which stands right behind the other curtain.
vec3 pastFolds(vec3 n){
  bool left=spot.x<2.5;
  // The sunny floor lights the left folds from below, the rod keeps their top dark. The last
  // folds on the right shade each other above the floor. Deep in the cloth all light is mixed.
  float hem=left?0.:(1.-smoothstep(-.12,.08,spot.y))*smoothstep(3.3,3.45,spot.x);
  float room=share.y*(left?mix(4.2,.3,smoothstep(.1,.95,spot.y))*mix(.3,1.15,smoothstep(1.62,1.72,spot.x))
    :1.-.35*hem);
  // Under the lintel the sunny folds on the right light the crests of each other.
  float crest=left?0.:share.y*share.y*smoothstep(.72,.86,spot.y)*(1.-smoothstep(1.06,1.24,spot.y))*(.6+.4*dot(n,vec3(-.6,0.,.8)));
  vec3 light=room*roomLight(spot,n)+(share.x-room)*skyTint*vec3(1.,1.,.82)*windowLight(spot,n)
    +((left?pow(share.w,.4):share.x)-room)*revealLight(spot,n)+.44*crest*revealTint;
  return mix(light,vec3(dot(light,vec3(.3,.6,.1))),left?.4:.6*hem);
}
void shine(vec3 n){
  vec3 a=.6*normalize(across),d=.6*normalize(down),grey=vec3(.3,.6,.1);
  front=pastFolds(n);back=pastFolds(-n);
  vec4 more=vec4(dot(pastFolds(normalize(n+a)),grey),dot(pastFolds(normalize(n+d)),grey),dot(pastFolds(normalize(a-n)),grey),dot(pastFolds(normalize(d-n)),grey));
  tilt=(more/(vec2(dot(front,grey),dot(back,grey)).xxyy+1e-5)-1.)*1.9;
  sun=share.w;
  straight=6.*pow(share.z,.6);
}
#endif
