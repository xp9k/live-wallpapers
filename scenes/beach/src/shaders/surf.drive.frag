// Where the water speeds up and down the pressure is not that of its depth alone. What drives this
// extra pressure, and where a front rises too fast and breaks: there it is a plain bore.
out vec4 push;
uniform int surfBlock; // cells of the tank in one of these
void main(){
  last=textureSize(surfState,0)-1;
  ivec2 c=ivec2(gl_FragCoord.xy),most=textureSize(surfPush,0)-1;
  float dx=surfGrid.x,dt=surfGrid.y,drive=0.,depth=0.,rise=0.;
  for(int y=0;y<surfBlock;y++)for(int x=0;x<surfBlock;x++){
    ivec2 at=c*surfBlock+ivec2(x,y);
    vec4 o=cell(at),l=cell(at-ivec2(1,0)),r=cell(at+ivec2(1,0)),d=cell(at-ivec2(0,1)),u=cell(at+ivec2(0,1));
    drive+=o.x*(o.y-l.y+o.z-d.z)/dx+o.w;
    depth+=o.x;
    rise=max(rise,-((o.x+r.x)*o.y-(o.x+l.x)*l.y+(o.x+u.x)*o.z-(o.x+d.x)*d.z)*.5/dx/sqrt(G*max(o.x,.05)));
  }
  float n=float(surfBlock*surfBlock);
  drive/=n;depth/=n;
  vec4 old=texelFetch(surfPush,c,0);
  // A breaking wave goes on breaking and draws its neighbours in.
  float near=0.;
  for(int y=-1;y<=2;y++)for(int x=-1;x<=1;x++)near=max(near,texelFetch(surfPush,clamp(c+ivec2(x,y),ivec2(0),most),0).w);
  // Gusts and crossing ripples hold one part of a crest back and tip another over.
  float x=place(vec2(c*surfBlock)).x,t=surfGrid.z,mood=1.+breeze.z/(1.+breeze.z)*(.42*sin(.83*x+.37*t+1.)+.38*sin(.47*x-.29*t)+.24*sin(1.61*x+.61*t+2.));
  float breaks=rise>mix(.56,.27,smoothstep(.4,.8,near))*max(.55,mood)?1.:old.w*exp(-dt/.22);
  push=vec4(old.x,-2.*drive/(dt*max(depth,.05)),depth,breaks);
  push.x=pressed(c,push);
}
