// What the other parts read: four layers in one picture, one above another.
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
    // The heap of tumbling water: highest at the front, thin half a metre behind it.
    float heap=0.;
    vec2 one=1./vec2(last+1);
    for(int i=0;i<6;i++){
      vec2 at=(here+vec2(0.,(.25-float(i)*.1)/surfGrid.x))*one;
      heap=max(heap,(.5*textureLod(surfHeap,at,0.).x+.25*(textureLod(surfHeap,at-vec2(one.x,0.),0.).x+textureLod(surfHeap,at+vec2(one.x,0.),0.).x))*(1.-abs(float(i)*.1-.15)/.5));
    }
    heap=min(1.,heap*1.3);
    layer_=vec4(mix(m,.25*(l+r+d+u),.35),vec2(r-l,d-u)/(2.*surfGrid.x),heap);
  }else if(part==1)layer_=vec4(.5*(o.y+cell(c-X).y),-.5*(o.z+cell(c-Y).z),texelFetch(surfFoamMap,c,0).xy);
  else if(part==2)layer_=texelFetch(surfFoamMap,c,0).zwzw;
  else layer_=texelFetch(surfDrift,c,0);
}
