// One frond, sprig or blade. The model lies flat: x across, y along the stem 0..1, z out of the
// face. Every plant bends it along its own curve from root over middle to tip.
attribute vec3 root,middle,tip,face;
attribute vec4 trait;   // number of the plant 0..1, width, dryness, droop
attribute vec3 tint;
attribute vec3 leafy;   // 1 on blades and 0 on stems, way along the pinna, number of the pinna
varying vec3 vTint;
varying vec4 vLeaf;     // way along the stem, blade, way along the pinna, number of the pinna
varying vec3 vVein;     // uv of the leaflet, dryness
void frond(out vec3 at,out vec3 turned){
  vec3 a=root,b=middle,c=tip;
  float size=distance(a,b)+distance(b,c),own=trait.x*40.;
  // The tip gives way most, the root not at all. Long fronds swing slower and wider.
  vec2 air=draught(root+vec3(own*.13,0.,0.));
  vec3 push=vec3(air.x,-.25*abs(air.y),air.y)*size*.045;
  float own2=breeze.y*.01047197551*floor(61.+trait.x*50.);
  push+=(sin(own2+own)*.5+.5*sin(own2*2.+own*3.))*face*size*.006*breeze.x;
  c+=push;b+=push*.3;
  float t=clamp(position.y,0.,1.),u=1.-t;
  vec3 along=normalize(2.*u*(b-a)+2.*t*(c-b)+1e-5);
  vec3 up=normalize(face-along*dot(face,along)),side=cross(along,up);
  vec3 p=position;
  float out_=abs(p.x);
  // Pinnae hang by their weight and tremble at their ends.
  float tremble=sin(own2*3.+leafy.z*37.+own)*.6+sin(own2*5.+leafy.z*91.)*.4;
  p.z+=-trait.w*out_*out_*2.2+(leafy.z-.5)*out_*.22+tremble*out_*leafy.y*.035*breeze.x*(.3+length(air));
  at=u*u*a+2.*u*t*b+t*t*c+(side*p.x*trait.y+up*p.z+along*(p.y-t))*size;
  vec3 n=normal;
  n.x+=sign(p.x)*trait.w*out_*3.;
  turned=normalize(side*n.x+along*n.y+up*n.z);
  vTint=tint;
  vLeaf=vec4(position.y,leafy);
  vVein=vec3(uv,trait.z);
}
