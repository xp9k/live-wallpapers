uniform vec4 waterSpan;  // sides of the picture as slopes, margin in metres
uniform vec3 waterReach; // near and far edge as slopes of the view, share of one row
varying vec2 waterAt,waterTilt;
varying vec3 waterPoint;
varying float waterHide; // above 0 the strip of a breaking wave covers this place, see breaker.vert

uniform highp sampler2D breakerLine; // see breaker.crest.frag
uniform vec4 breakerSpan;
// The strip is wider on all sides than what it hides, and its rim lies on the sea.
float covered(vec2 q){
  float most=-4.,col=(q.x-breakerSpan.x)/(breakerSpan.y-breakerSpan.x)*(breakerSpan.z-1.);
  if(col<0.||col>=breakerSpan.z-1.)return most;
  int c=int(col);
  for(int i=0;i<CRESTS;i++){
    vec4 one=texelFetch(breakerLine,ivec2(c,4*i),0);
    if(one.z<=.24)continue;
    int k=int(floor(texelFetch(breakerLine,ivec2(c,4*i+3),0).z+.5));
    if(k<0)continue;
    vec4 two=texelFetch(breakerLine,ivec2(c+1,4*k),0);
    float there=min(one.z,two.z);
    if(there<=.24)continue;
    one=mix(one,two,col-float(c));
    float x=(one.x+q.y)/max(one.y,.3);
    most=max(most,min(min(x+5.4,3.4-x),min(20.*(there-.24),60.*(one.y-.05))));
  }
  return most;
}
void main(){
  // More rows where the waves rise. The deep sea and the sand use a perspective grid.
  float u=position.y,s,row;
  if(u>.25&&u<.72){
    s=mix(28.,13.,(u-.25)/.47);
    row=15./.47*waterReach.z;
  }else{
    bool far=u<=.25;
    float start=far?waterReach.y:3.6/13.,end=far?3.6/28.:waterReach.x;
    float span=far?.25:.28;
    s=3.6/mix(start,end,(far?u:u-.72)/span);
    row=s*s/3.6*waterReach.z*(end-start)/span;
  }
  vec2 q=vec2(mix(waterSpan.x*s-waterSpan.z,waterSpan.y*s+waterSpan.z,position.x),-s);
  float share=surfShare(q),ground=bed(q);
  vec3 p=vec3(q.x,0.,q.y);
  waterTilt=vec2(0.);
  if(share<1.){
    // Far away the net is too wide for the waves: they go on as slopes only.
    float seen=1.-smoothstep(2.,7.,row);
    vec3 move=swellTrain(q,waterTilt);
    waterTilt*=(1.-share)*(1.-smoothstep(4.,14.,row));
    p+=move*seen;
  }
  if(share>0.)p=mix(p,vec3(q.x,max(ground,surfLayer(q,0.).x),q.y),share);
  waterHide=s>8.&&s<37.?covered(q):-1.;
  vec3 part=waterShare(p.y-ground);
  p+=swellWind(q,part,row)*(1.-smoothstep(3.,9.,row));
  p.y=max(p.y,ground);
  waterAt=q;
  waterPoint=p;
  // Under the strip the sea dips down instead of ending: whatever the strip leaves open at an edge shows water, not the sky.
  gl_Position=projectionMatrix*viewMatrix*vec4(p-vec3(0.,.7*clamp(3.*waterHide,0.,1.),0.),1.);
}
