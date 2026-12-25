uniform vec4 waterSpan;  // sides of the picture as slopes, margin in metres
uniform vec3 waterReach; // near and far edge as slopes of the view, share of one row
varying vec2 waterAt,waterTilt;
varying vec3 waterPoint;
void main(){
  // Rows are even in the picture. The sand that only the highest waves reach gets few of them.
  const vec2 bend=vec2(.9,.355);
  bool dry=position.y>bend.x;
  float drop=dry?mix(bend.y,waterReach.x,(position.y-bend.x)/(1.-bend.x)):mix(waterReach.y,bend.y,position.y/bend.x);
  float s=3.6/drop,row=s*s/3.6*waterReach.z*(dry?waterReach.x-bend.y:bend.y)/(dry?1.-bend.x:bend.x);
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
  if(share>0.)p=mix(p,surfMove(q),share);
  vec3 part=waterShare(p.y-ground);
  p+=swellWind(q,part,row)*(1.-smoothstep(3.,9.,row));
  p.y=max(p.y,ground);
  waterAt=q;
  waterPoint=p;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}
