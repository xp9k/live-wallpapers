// Nonlinear shallow water in the scheme of Stelling and Duinmeijer: it keeps the momentum in
// breaking fronts, a still lake still and every depth positive.
out vec4 state;
// The swell and a few short crossing waves that make every crest uneven. No crest is straight: one part
// comes earlier than another. Above its usual strength the swell grows slower than the setting, as
// high waves break before they get here.
float surfComes(float x,float t){
  float late=.55*sin(.23*x+.11*t+2.)+.35*sin(.51*x-.07*t);
  // Along the shore a crest is high here and low there, so that it does not break everywhere at once.
  float high=.93+.27*sin(.17*x+.23*t+1.)+.2*sin(.29*x-.31*t+4.),mild=breeze.z>1.?(1.+.4*(breeze.z-1.))/breeze.z:1.;
  return surfGrid.w*mild*(high*trainAt(x,t+late)+breeze.z*(.045*cos(1.71*t+.29*x+.7)+.040*cos(1.93*t-.37*x+2.9)+.035*cos(2.17*t+.56*x+5.1)+.03*cos(2.48*t-.61*x+1.4)));
}
void main(){
  last=textureSize(surfState,0)-1;
  ivec2 c=ivec2(gl_FragCoord.xy),X=ivec2(1,0),Y=ivec2(0,1);
  vec4 o=cell(c),l=cell(c-X),r=cell(c+X),d=cell(c-Y),u=cell(c+Y);
  if(o.x+l.x+r.x+d.x+u.x==0.){state=vec4(0.);return;}
  vec4 rr=cell(c+2*X),uu=cell(c+2*Y),rd=cell(c+X-Y),ru=cell(c+X+Y),lu=cell(c-X+Y);
  float zo=ground(c),zl=ground(c-X),zr=ground(c+X),zrr=ground(c+2*X),zd=ground(c-Y),zu=ground(c+Y),zuu=ground(c+2*Y),zrd=ground(c+X-Y),zru=ground(c+X+Y),zlu=ground(c-X+Y);
  float eo=o.x+zo,el=l.x+zl,er=r.x+zr,err=rr.x+zrr,ed=d.x+zd,eu=u.x+zu,euu=uu.x+zuu,erd=rd.x+zrd,eru=ru.x+zru,elu=lu.x+zlu;
  float dx=surfGrid.x,dt=surfGrid.y;
  // What passes the faces around the two that change here.
  float Fl=l.y*sill(l.y,el,eo,max(zl,zo)),F=o.y*sill(o.y,eo,er,max(zo,zr)),Fr=r.y*sill(r.y,er,err,max(zr,zrr));
  float Fu=u.y*sill(u.y,eu,eru,max(zu,zru)),Flu=lu.y*sill(lu.y,elu,eu,max(zlu,zu));
  float Hd=d.z*sill(d.z,ed,eo,max(zd,zo)),H=o.z*sill(o.z,eo,eu,max(zo,zu)),Hu=u.z*sill(u.z,eu,euu,max(zu,zuu));
  float Hrd=rd.z*sill(rd.z,erd,er,max(zrd,zr)),Hr=r.z*sill(r.z,er,eru,max(zr,zru));
  vec2 v=o.yz;
  float hx=max(.002,.5*(o.x+r.x)),hy=max(.002,.5*(o.x+u.x));
  v.x-=dt/dx*((max(Fl+F,0.)*(o.y-l.y)+min(F+Fr,0.)*(r.y-o.y)+max(Hd+Hrd,0.)*(o.y-d.y)+min(H+Hr,0.)*(u.y-o.y))*.5/hx+G*(er-eo));
  v.y-=dt/dx*((max(Hd+H,0.)*(o.z-d.z)+min(H+Hu,0.)*(u.z-o.z)+max(Fl+Flu,0.)*(o.z-l.z)+min(F+Fu,0.)*(r.z-o.z))*.5/hy+G*(eu-eo));
  // The two layers of a column do not run alike (see surf.under.frag). What the faster one carries ahead counts as well.
  vec2 So=flowAt(gl_FragCoord.xy).xy,Sr=flowAt(gl_FragCoord.xy+vec2(1.,0.)).xy,Su=flowAt(gl_FragCoord.xy+vec2(0.,1.)).xy;
  vec2 Spp=flowAt(gl_FragCoord.xy+.5).xy,Spm=flowAt(gl_FragCoord.xy+vec2(.5,-.5)).xy,Smp=flowAt(gl_FragCoord.xy+vec2(-.5,.5)).xy;
  float pp=.25*(o.x+r.x+u.x+ru.x)*Spp.x*Spp.y;
  v-=dt/dx*vec2(r.x*Sr.x*Sr.x-o.x*So.x*So.x+pp-.25*(o.x+r.x+d.x+rd.x)*Spm.x*Spm.y,u.x*Su.y*Su.y-o.x*So.y*So.y+pp-.25*(o.x+l.x+u.x+lu.x)*Smp.x*Smp.y)/max(vec2(hx,hy),.03);
  // Waves as short as the grid die out.
  v+=.012*dt/(dx*dx)*vec2(l.y+r.y+d.y+u.y-4.*o.y,l.z+r.z+d.z+u.z-4.*o.z);
  // Part of the falling head acts as a local pressure on the surface. It sends water away on both sides of the contact.
  if(min(o.x,u.x)>.01)v.y+=dt*crestPush(c.x,NEAR+float(c.y+1)*dx);
  float wx=max(eo,er)-max(zo,zr),wy=max(eo,eu)-max(zo,zu);
  // Manning drag over sand, integrated implicitly so even a thin backwash cannot reverse in a step.
  // Below 4 mm limit the roughness term and let viscous drag take over in the film.
  const float roughness=.021;
  vec2 depth=max(vec2(wx,wy),.004);
  // The ground feels the lower layer only.
  vec2 slip=.5*vec2(So.x+Sr.x,So.y+Su.y),drag=dt*G*roughness*roughness*length(v-slip)*pow(depth,vec2(-4./3.));
  v=(v+drag*slip)/(1.+drag+dt*3e-6/max(vec2(wx*wx,wy*wy),1e-6));
  v=clamp(v,-5.,5.)*step(4e-4,vec2(wx,wy));
  // Far beside the picture the water calms down: no current may feed itself through the open sides.
  float side=min(gl_FragCoord.x,float(last.x+1)-gl_FragCoord.x)*dx;
  v/=1.+dt*vec2(6.,1.5)*(1.-smoothstep(0.,3.,side));
  if(c.x==last.x)v.x=l.y;
  // At the seaward edge the swell comes in, and everything that runs out leaves.
  if(c.y==last.y)v.y=sqrt(G/-zo)*(eo-2.*surfComes(place(gl_FragCoord.xy).x,surfGrid.z));
  // The rise of the surface moves with the water. Where the pressure is that of the depth, it follows.
  vec2 m=.5*vec2(o.y+l.y,o.z+d.z);
  float w=o.w-dt/dx*(m.x>0.?m.x*(o.w-l.w):m.x*(r.w-o.w))-dt/dx*(m.y>0.?m.y*(o.w-d.w):m.y*(u.w-o.w));
  float breaks=textureLod(surfPush,gl_FragCoord.xy/vec2(last+1),0.).w;
  w=mix(-o.x*(o.y-l.y+o.z-d.z)/dx,w,smoothstep(.1,.22,o.x)*(1.-smoothstep(.3,.8,breaks)));
  state=vec4(o.x,v,w);
}
