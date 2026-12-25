uniform highp sampler2DArray swellMove,swellSlope,swellFold;
uniform sampler2D swellCourse;
uniform mat2 swellTurn[3];
uniform float swellSize;
// How much of the long, middle and short wind waves lives in water of this depth.
vec3 waterShare(float depth){return smoothstep(vec3(.15,.05,.012),vec3(2.2,.8,.2),vec3(depth));}
// Shift and height of the wind waves; share: how much of long, middle and short waves is left here.
// width: distance of the points that ask, waves shorter than that are left out.
vec3 swellWind(vec2 q,vec3 share,float width){
  vec3 lod=log2(max(vec3(1.),width*swellSize/SWELL_SIDES)),sum=vec3(0.);
  for(int i=0;i<2;i++)if(share[i]>0.)sum+=share[i]*textureLod(swellMove,vec3(swellTurn[i]*q,float(i)),lod[i]).xyz;
  return sum;
}
// Slope of the wind waves in xy, in zw the mean square of what is too small to be seen.
vec4 swellTilt(vec2 q,vec3 share){
  vec4 sum=vec4(0.);
  for(int i=0;i<3;i++){
    vec4 s=texture(swellSlope,vec3(swellTurn[i]*q,float(i)));
    sum+=vec4(s.xy*share[i],max(vec2(0.),s.zw-s.xy*s.xy)*share[i]*share[i]);
  }
  return sum;
}
// The long swell out at sea: shift in x and z, height in y; its slope in x and z.
vec3 swellTrain(vec2 q,out vec2 slope){
  vec3 sum=vec3(0.);
  slope=vec2(0.);
  float u=clamp(log(max(-q.y,SWELL_NEAR)/SWELL_NEAR)*SWELL_STEP,0.,float(SWELL_PLACES-1)-.01),f=fract(u);
  for(int i=0;i<train.length();i++){
    vec4 c=mix(texelFetch(swellCourse,ivec2(int(u),i),0),texelFetch(swellCourse,ivec2(int(u)+1,i),0),f);
    float p=train[i].x*breeze.y+train[i].z*q.x+train[i].w+c.x,h=breeze.z*train[i].y*c.y;
    // Crests of the swell are a little sharper than its troughs.
    vec2 k=vec2(train[i].z,-c.z);
    float n=length(k),steep=.5*n*h;
    sum+=vec3(-k.x/n*h*sin(p),h*(cos(p)+steep*cos(2.*p)),-k.y/n*h*sin(p)).xyz;
    slope-=k*h*(sin(p)+2.*steep*sin(2.*p));
  }
  return sum;
}
