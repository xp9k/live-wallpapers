// The pressure below the crests acts, then the water moves: every cell gains what passes its faces.
out vec4 state;
void main(){
  last=textureSize(surfState,0)-1;
  ivec2 c=ivec2(gl_FragCoord.xy),x=ivec2(1,0),y=ivec2(0,1);
  vec4 o=cell(c),l=cell(c-x),r=cell(c+x),d=cell(c-y),u=cell(c+y);
  if(o.x+l.x+r.x+d.x+u.x==0.){state=vec4(0.);return;}
  float zo=ground(c),zl=ground(c-x),zr=ground(c+x),zd=ground(c-y),zu=ground(c+y);
  float dx=surfGrid.x,dt=surfGrid.y,eo=o.x+zo;
  // Slope of the pressure over a whole cell of its coarse grid: smooth, without the kinks between them.
  vec2 one=1./vec2(last+1),wide=.5/vec2(textureSize(surfPush,0)),X=vec2(.5,0.),Y=vec2(0.,.5);
  float k=.25*dt/(dx*wide.x*float(last.x+1));
  #define Q(a,b) textureLod(surfPush,(gl_FragCoord.xy+(a))*one+(b)*wide,0.).x
  #define SLOPE(a,b) (Q(a,b)-Q(a,-(b)))
  // Both cells must apply exactly the same correction to their common face.
  // At a dry edge the hydrostatic step alone advances or drains the sheet.
  vec4 wet=step(4e-4,min(vec4(r.x,u.x,l.x,d.x),o.x));
  vec2 v=o.yz-k*vec2(SLOPE(X,2.*X),c.y==last.y?0.:SLOPE(Y,2.*Y))*wet.xy;
  float vl=l.y-k*SLOPE(-X,2.*X)*wet.z,vn=d.z-k*SLOPE(-Y,2.*Y)*wet.w;
  float right=v.x*sill(v.x,eo,r.x+zr,max(zo,zr)),left=c.x>0?vl*sill(vl,l.x+zl,eo,max(zl,zo)):right;
  float far=v.y*sill(v.y,eo,u.x+zu,max(zo,zu)),near=c.y>0?vn*sill(vn,d.x+zd,eo,max(zd,zo)):0.;
  if(c.x==last.x)right=left;
  float h=max(0.,o.x-dt/dx*(right-left+far-near));
  // Above the still water a thin sheet sinks into the sand, the faster the higher and drier the beach.
  if(zo>0.)h=max(0.,h-dt*(.0012+.03*smoothstep(.2,.6,zo))*(1.-smoothstep(.01,.08,h)));
  state=vec4(h,v,o.w+2.*dt*Q(vec2(0.),vec2(0.))/max(o.x,.1));
  // Should a number ever run away, the sea begins anew there.
  if(any(isnan(state))||any(isinf(state))||h>6.)state=vec4(max(0.,-zo),0.,0.,0.);
}
