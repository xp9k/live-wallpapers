// What the other parts read: five layers in one picture, one above another.
out vec4 layer_;
uniform sampler2D surfFoamMap,surfDrift;
float level(ivec2 c){return cell(c).x+ground(c);}
void main(){
  last=textureSize(surfState,0)-1;
  int rows=last.y+1,part=int(gl_FragCoord.y)/rows;
  vec2 here=gl_FragCoord.xy-vec2(0.,float(part*rows));
  ivec2 c=ivec2(here),X=ivec2(1,0),Y=ivec2(0,1);
  vec4 o=cell(c);
  if(part==0){
    float l=level(c-X),r=level(c+X),d=level(c-Y),u=level(c+Y),m=level(c);
    // Round the one-cell step of a bore along its direction of travel. Filter its
    // normal over the same width so a moving step cannot light up one row at a time.
    float dx=surfGrid.x,dd=level(c-2*Y),uu=level(c+2*Y);
    float wet=smoothstep(.03,.16,o.x);
    float h=mix(m,.25*(l+r+d+u),.35);
    h=mix(h,(dd+4.*d+6.*m+4.*u+uu)/16.,wet);
    float slope=mix(d-u,.5*(d-u)+.25*(dd-uu),wet);
    layer_=vec4(h,vec2(r-l,slope)/(2.*dx),0.);
  }else if(part==3)layer_=texelFetch(surfDrift,c,0);
  else{
    // The upper layer of the current, with the foam on it. The lower one, with the sand.
    vec4 under=texelFetch(surfUnder,c,0);
    vec2 v=.5*vec2(o.y+cell(c-X).y,o.z+cell(c-Y).z);
    if(part==1)layer_=vec4((v+under.xy)*vec2(1.,-1.),texelFetch(surfFoamMap,c,0).xy);
    else if(part==2)layer_=vec4(texelFetch(surfFoamMap,c,0).zw,under.z,min(1.,under.w/.9));
    else layer_=vec4((v-under.xy)*vec2(1.,-1.),v*vec2(1.,-1.));
  }
}
