// How every material of the castle looks: colours without light, relief and snow, all made of noise
// in metres of the world, so nothing repeats. Colours are those of weathered things on a photograph.
// render.js builds one program for each skin: noises + shapes + skins[name] + its own main().
export const noises=`
uvec3 pcg(uvec3 v){
  v=v*1664525u+1013904223u;
  v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;
  v^=v>>16u;
  v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;
  return v;
}
vec3 dice(vec3 cell){return vec3(pcg(uvec3(ivec3(floor(cell)))))*(1./4294967295.);}
float dice1(vec3 cell){return float(pcg(uvec3(ivec3(floor(cell)))).x)*(1./4294967295.);}
// Smooth noise, 0..1, mean .5.
float noise(vec3 p){
  vec3 i=floor(p),f=p-i;
  f=f*f*f*(f*(f*6.-15.)+10.);
  vec2 o=vec2(0.,1.);
  return mix(mix(mix(dice1(i),dice1(i+o.yxx),f.x),mix(dice1(i+o.xyx),dice1(i+o.yyx),f.x),f.y),
    mix(mix(dice1(i+o.xxy),dice1(i+o.yxy),f.x),mix(dice1(i+o.xyy),dice1(i+o.yyy),f.x),f.y),f.z);
}
const mat3 turn=mat3(0.,.8,.6,-.8,.36,-.48,-.6,-.48,.64);
float fbm(vec3 p,int n){
  float sum=0.,part=.5,all=0.;
  for(int i=0;i<n;i++){sum+=part*noise(p);all+=part;p=turn*p*2.03+17.3;part*=.5;}
  return sum/all;
}
float ridged(vec3 p,int n){
  float sum=0.,part=.5,all=0.;
  for(int i=0;i<n;i++){sum+=part*(1.-abs(noise(p)*2.-1.));all+=part;p=turn*p*2.07+9.1;part*=.5;}
  return sum/all;
}
// Cells: distance to the nearest point, to the border between two cells, and a number of the cell.
vec3 cells(vec2 p,float loose,float seed){
  vec2 i=floor(p),f=p-i,near=vec2(0.),way=vec2(0.);
  float best=9.,id=0.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    vec2 g=vec2(x,y);vec3 r=dice(vec3(i+g,seed));
    vec2 d=g+.5+(r.xy-.5)*loose-f;float e=dot(d,d);
    if(e<best){best=e;near=g;way=d;id=r.z;}
  }
  float edge=9.;
  for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){
    vec2 g=near+vec2(x,y);vec3 r=dice(vec3(i+g,seed));
    vec2 d=g+.5+(r.xy-.5)*loose-f;
    if(dot(way-d,way-d)>1e-5)edge=min(edge,dot(.5*(way+d),normalize(d-way)));
  }
  return vec3(sqrt(best),edge,id);
}
float band(float a,float b,float x){return smoothstep(a,b,x);}
// Straight light of a colour that is written as on a screen.
vec3 rgb(int hex){vec3 c=vec3(hex>>16&255,hex>>8&255,hex&255)/255.;return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));}
float grey(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
`
// What a skin is told about a place, and what it answers.
export const shapes=`
struct Spot{
  vec3 p;        // the world, metres
  vec3 n;        // the smooth face of the model
  vec3 own;      // the place in the piece itself, y along its longest side
  vec2 uv;       // metres on a wall or roof: across and upwards; on a floor x and z
  float seed;    // a number of the piece, 0..1; for modelled stones and panes their tint
  float made;    // 1: single stones and panes are modelled
  float open;    // 0..1, does snow fall here
  float grain;   // size of a pixel here, metres
};
struct Look{
  vec3 colour;   // share of the light that comes back, straight
  float hollow;  // 0..1, less in joints and pits, where the light of the sky hardly gets
  vec3 shine;    // light of its own
  float hold;    // how well snow holds on it: 0 not at all, 1 as on rough stone
  float soft;    // 0..1: how much of the relief is left when it is lit
};
// Courses of uneven height, blocks of uneven length. inner: place in the block from its lower left corner.
struct Block{vec2 id;vec2 inner;vec2 size;float edge;};
Block ashlar(vec2 uv,vec2 size,float loose){
  float y=uv.y/size.y,r=floor(y);
  float low=r+.34*loose*(dice1(vec3(r,7.,1.))-.5);
  if(y<low)r-=1.;
  else if(y>r+1.+.34*loose*(dice1(vec3(r+1.,7.,1.))-.5))r+=1.;
  low=r+.34*loose*(dice1(vec3(r,7.,1.))-.5);
  float high=r+1.+.34*loose*(dice1(vec3(r+1.,7.,1.))-.5);
  float x=uv.x/size.x+.5*r+.37*dice1(vec3(r,3.,5.)),c=floor(x);
  float left=c+.62*loose*(dice1(vec3(c,r,2.))-.5);
  if(x<left)c-=1.;
  else if(x>c+1.+.62*loose*(dice1(vec3(c+1.,r,2.))-.5))c+=1.;
  left=c+.62*loose*(dice1(vec3(c,r,2.))-.5);
  float right=c+1.+.62*loose*(dice1(vec3(c+1.,r,2.))-.5);
  Block b;
  b.id=vec2(c,r);
  b.inner=vec2(x-left,y-low)*size;
  b.size=vec2(right-left,high-low)*size;
  vec2 d=min(b.inner,b.size-b.inner);
  b.edge=min(d.x,d.y);
  // Corners are a little worn.
  vec2 k=max(.03-d,0.);
  b.edge=min(b.edge,.03-length(k));
  return b;
}
// ---- What shows only close by
// How much of the finest detail a place may show: all of it nearer than 21 m, most at the gable, none beyond 42.
float nearby(Spot s){return band(.0172,.0085,s.grain);}
// Grain that is never finer than the picture can show.
float coarser(Spot s){return min(1.,.0080/s.grain);}
// Metres on the face of a stone, steady even where its normal wavers: along the wall and upwards.
vec2 onFace(vec3 p,vec3 n){
  if(abs(n.y)>.75)return p.xz;
  float a=floor(atan(n.z,n.x)/.39269908+.5)*.39269908;
  return vec2(dot(p.xz,vec2(-sin(a),cos(a))),p.y);
}
// Pits where softer grains have fallen out: 0..1, 1 in the middle of one. share: how many cells hold one.
float pitted(vec3 p,float size,float share){
  vec3 g=turn*p/size,c=floor(g-.5);float best=0.,rag=(noise(g*2.9)-.5)*.75;
  for(int n=0;n<8;n++){
    vec3 o=vec3(n&1,n>>1&1,n>>2),r=dice(c+o+size*900.);
    if(dice1(c+o+5.)>share)continue;
    best=max(best,1.-band(.45,1.,length((c+o+.5+(r-.5)*.8-g)*vec3(1.,1.+.7*r.x,1.))/(.14+.32*r.y*r.y)+rag));
  }
  return best;
}
// Marks of the mason's tools on a face, height 0..1; every stone was worked by another hand. r: its numbers.
float tooling(vec2 q,vec3 r,vec3 p,float grain){
  float a=r.x<.30?.85+.3*r.y:r.x<.52?-.95+.3*r.y:r.x<.70?1.5+.14*r.y:.2*r.y;
  vec2 d=vec2(cos(a),sin(a));
  float across=dot(q,vec2(-d.y,d.x)),along=dot(q,d),wide=max(mix(.017,.028,r.z),2.9*grain);
  float line=(across+(noise(vec3(along*2.3,across*3.,r.z*50.))-.5)*.013)/wide,row=floor(line),f=fract(line);
  // A furrow is a row of strokes, each deep at its beginning.
  float at=along/mix(.07,.15,dice1(vec3(row,r.z*97.,3.)))+dice1(vec3(row,r.z*61.,9.)),stroke=band(.02,.12,fract(at))*band(1.,.55,fract(at));
  float furrow=1.-band(.0,.42,abs(f-.5))*1.;
  // Others were only pecked with the point.
  float pecks=pitted(p+r.z*3.,.024,.85);
  return 1.-(r.y<.68?furrow*(.35+.65*stroke):pecks);
}
// A hairline crack across the face of a stone: 1 in the middle of the line. It is open, thins out towards its
// ends and goes its own way in every stone, most have none. r: numbers of the stone, wide: half its width.
float cracks(vec2 q,vec3 r,float wide){
  if(fract(r.x*7.3+r.z*3.1)>.42)return 0.;
  float a=r.y*6.2832;vec2 d=vec2(cos(a),sin(a));
  float along=dot(q,d),across=dot(q,vec2(-d.y,d.x));
  across+=.075*(noise(vec3(along*3.1,across*.7,r.z*40.))-.5)+.026*(noise(vec3(along*12.,across*2.,r.x*40.))-.5)+.008*(noise(vec3(along*43.,across*9.,r.y*40.))-.5);
  float u=across/.95+r.x*5.,f=fract(along/1.25+r.z*9.+floor(u)*.37),open=band(.0,.10,f)*band(.58,.16,f);
  if(open<=0.)return 0.;
  wide*=.35+.65*open;
  return (1.-band(wide*.3,wide,abs(fract(u)-.5)*.95))*band(0.,.3,open);
}
float hair(float grain){return max(.0024,grain*.58);}
// Crusts of lichen: round colonies with a pale rim, crowded in some places, none in others. rgb and share.
vec4 lichen(Spot s,float much){
  float region=band(.50,.70,fbm(s.p*1.25+31.,3)+much);
  vec4 best=vec4(0.);
  if(region<=0.)return best;
  float ragged=(noise(s.p*52.)-.5)*.75+(noise(s.p*125.)-.5)*.45;
  for(int i=0;i<2;i++){
    float size=i==0?.13:.052;vec3 g=s.p/size+float(i)*7.3,c=floor(g);
    for(int n=0;n<27;n++){
      vec3 o=vec3(n%3,n/3%3,n/9)-1.,r=dice(c+o+float(i)*61.);
      float own=dice1(c+o+17.);
      if(own>.42*region)continue;
      float k=length((c+o+.2+.6*r-g)*size)/(size*(.17+.27*r.x))+ragged;
      float on=band(1.,.86,k);if(on<=best.a)continue;
      vec3 tint=r.z<.08?rgb(0x8d7443):r.z<.50?rgb(0x8f917c):r.z<.8?rgb(0xaaa99b):rgb(0x6d6f5f);
      best=vec4(tint*(.62+.46*band(.25,.9,k))*(.80+.4*noise(s.p*170.)),on*(.55+.4*r.y));
    }
  }
  return best;
}
// Moss: dark cushions that break up into grains at their rim. grow: 0 it finds no hold, 1 it covers half of the place.
vec4 moss(vec3 p,float grow){
  if(grow<=.2)return vec4(0.);
  vec3 q=turn*p;float n=fbm(q*6.1+3.,4)*.50+noise(turn*q*33.)*.20+noise(q*86.)*.17+noise(turn*q*131.)*.13,on=band(.0,.10,n-mix(.80,.42,grow));
  vec3 c=mix(rgb(0x2b2c20),rgb(0x565940),band(.3,.9,noise(p*120.)*.6+noise(p*47.)*.4));
  return vec4(mix(rgb(0x4d4a39),c,on),on*(.62+.38*on));
}
// Metres up to the ledge above a place of the foreground: from there dark water runs and salt comes out.
float ledge(vec3 p){
  if(p.z<-12.6||p.z>-9.9)return 9.;
  float top=abs(p.x)<7.45?(p.y>.34?.93:.25):p.x>0.?(p.y>5.79?6.2:p.y>.5?5.78:.38):p.y>.5?4.1:.38;
  return p.y<top?top-p.y:9.;
}
vec3 stained(Spot s,vec3 c,float wall,float strong){
  float fall=ledge(s.p);if(fall>8.)return c;
  // Long tongues, each with its own length and beginning, they wander a little and grow thinner.
  vec2 on=onFace(s.p,s.n);float x=on.x+.030*(noise(vec3(on*2.6,3.))-.5)+.012*noise(s.p*17.);
  float t=noise(vec3(x*13.,on.y*.7,floor(s.p.z*.2)))*.55+noise(vec3(x*37.,on.y*1.5,7.))*.45,far=.30+1.5*noise(vec3(x*7.,1.,2.));
  float begin=band(0.,.05,fall-.05*noise(s.p*23.)),dark=band(.42,.74,t+.16*exp(-fall*4.)-.16*fall/far)*band(1.2,.1,fall/far)*begin*wall*strong;
  dark*=.7+.6*noise(s.p*45.)*(1.-dark);
  c=mix(c,c*vec3(.46,.465,.45),dark*.85);
  float salt=band(.60,.76,noise(vec3(x*19.+5.,on.y*1.1,3.))*.65+noise(s.p*31.)*.35)*exp(-fall*2.4)*begin*(1.-dark)*wall*strong;
  c=mix(c,rgb(0xb5b1a6)*(.85+.3*noise(s.p*140.)),salt*.45);
  // Under the iron arm of the left lantern: a little rust.
  vec2 e=s.p.xz-vec2(-7.66,-10.96);
  if(dot(e,e)<.03&&s.p.y<3.2)c=mix(c,rgb(0x5d3b24),.62*band(.45,.70,noise(vec3(s.p.z*60.,s.p.y*1.6,1.)))*exp(-(3.2-s.p.y)*1.3)*band(.13,.03,abs(e.y)));
  return c;
}
// Relief and colour of dressed stone, for walls and for the lighter pieces round openings.
Block block(Spot s,vec2 size,float loose){
  if(s.made<.5)return ashlar(s.uv,size,loose);
  Block b;b.id=vec2(floor(s.seed*4096.),7.);b.inner=s.uv;b.size=vec2(1.);b.edge=1.;return b;
}
float stoneRelief(Spot s,vec2 size,float loose,float rough){
  Block b=block(s,size,loose);
  vec3 q=s.p*1.;
  float worn=(noise(q*38.)-.5)*.007+(noise(q*11.)-.5)*.009;
  float face=band(.002,.013,b.edge+worn);
  float lift=s.made>.5?0.:(dice1(vec3(b.id,11.))-.5)*.011*rough;
  // Marks of the chisel: strokes in a direction of each block.
  float a=dice1(vec3(b.id,4.))*2.4-1.2;vec2 along=vec2(cos(a),sin(a));
  float across=dot(b.inner,along)*46.+noise(vec3(b.inner*9.,b.id.x))*2.2,strokes=abs(fract(across)-.5)*2.;
  strokes*=band(.25,.6,noise(vec3(b.inner*5.,b.id.y+3.)));
  float pits=band(.70,.90,noise(q*52.))*.0017+band(.72,.90,noise(q*21.))*.0026;
  float skin=(fbm(q*7.,4)-.5)*.012*rough+(noise(q*90.)-.5)*.0016;
  // A corner broken off here and there.
  float chip=band(.80,.90,noise(vec3(b.id*3.1,1.)+vec3(b.inner*7.,0.)))*band(.09,.0,b.edge)*.012*rough;
  float h=face*(.012+lift)+face*(strokes*.0009+skin-pits-chip),near=nearby(s);
  if(near>0.){
    vec3 r=dice(vec3(b.id,31.));vec2 on=s.made>.5?onFace(q,s.n):b.inner;
    h+=near*face*((tooling(on,r,q,s.grain)-1.)*.0030*(.25+.75*band(.36,.60,fbm(q*3.7+r.z*9.,3)))*mix(.6,1.,rough)-cracks(on,r,hair(s.grain))*.0032
      +(noise(q*64.*coarser(s))-.5)*.0022-pitted(q,.045,.30)*.0045);
  }
  return h;
}
Look stonePaint(Spot s,vec3 base,vec2 size,float loose,float uneven){
  Block b=block(s,size,loose);
  vec3 r=dice(vec3(b.id,19.)),r2=dice(vec3(b.id,23.));
  float worn=(noise(s.p*38.)-.5)*.007+(noise(s.p*11.)-.5)*.009,face=band(.003,.011,b.edge+worn);
  // Every block came from another bed of the quarry: grey-beige, grey-brown, some nearly grey.
  vec3 c=base*mix(1.-.34*uneven,1.+.26*uneven,s.made>.5?s.seed:r.x);
  c=mix(c,grey(c)*vec3(1.015,1.,.97),.35+.55*band(.35,.9,r.y));
  c=mix(c,c*vec3(1.08,.97,.84),.6*uneven*band(.74,1.,r2.x));
  c*=mix(1.,.72,uneven*band(.80,.95,r2.y));
  // Beds inside the stone and slow patches of weather over the wall.
  c*=.90+.20*fbm(vec3(b.inner*vec2(3.,16.),r.z*40.),4);
  c*=.80+.40*fbm(s.p*.55,4);
  c*=.93+.14*noise(s.p*60.)*(.4+.6*noise(s.p*9.));
  // Water has run down in long dark tongues where the rain gets.
  float wall=1.-band(.35,.8,abs(s.n.y));
  vec3 down=s.p*vec3(1.,.07,1.);
  float run=fbm(down*2.6+noise(s.p*vec3(.8,.5,.8))*1.4,4);
  float thin=fbm(down*14.,3);
  float wet=band(.50,.72,run*.72+thin*.28)*wall*(.35+.65*s.open);
  c*=mix(vec3(1.),vec3(.52,.52,.53),wet*.85);
  // Low down the wall is damp, nearly black in places, with a breath of green.
  float damp=wall*band(1.9,.1,s.p.y+1.5*(fbm(s.p*vec3(1.1,.7,1.1)+21.,4)-.5))*step(-1.,s.p.y);
  c=mix(c,c*vec3(.50,.515,.48),damp*.75);
  // Hoarfrost on what the wind reaches: thin, uneven, greyer than snow.
  float rime=band(.48,.74,fbm(s.p*2.3+3.,5))*s.open*(1.-damp)*(.55+.45*noise(s.p*110.));
  c=mix(c,vec3(.50,.515,.535),rime*.30);
  // Lichen: grey-green crusts and a few ochre ones, never bright.
  float crust=band(.62,.70,fbm(s.p*3.1+31.,5))*band(.45,.65,noise(s.p*.7+5.))*s.open;
  c=mix(c,mix(rgb(0x767563),rgb(0x8f8a78),noise(s.p*25.)),crust*.55*(.5+.5*noise(s.p*70.)));
  // Mortar: sandy where it is fresh, dark and hollow elsewhere.
  vec3 joint=mix(base*.42,base*.95,band(.52,.72,fbm(s.p*1.7+9.,3)));
  c=mix(joint*(.75+.5*noise(s.p*80.)),c,face);
  // Soot-grey edges.
  c*=mix(.80,1.,band(.0,.05,b.edge+worn*2.));
  float near=nearby(s),deep=0.;
  if(near>0.){
    vec3 r3=dice(vec3(b.id,31.));vec2 on=s.made>.5?onFace(s.p,s.n):b.inner;
    deep=(1.-tooling(on,r3,s.p,s.grain))*band(.36,.60,fbm(s.p*3.7+r3.z*9.,3));
    float line=cracks(on,r3,hair(s.grain)),pit=pitted(s.p,.045,.30);
    c*=1.-near*(.30*deep+.62*line+.42*pit);
    vec4 crusts=lichen(s,-.02);c=mix(c,crusts.rgb,crusts.a*near*.8*(1.-damp*.5));
    c*=1.+near*(.46*(noise(s.p*88.*coarser(s))-.5)+.26*(noise(s.p*47.*coarser(s)+9.)-.5));
    vec4 green=moss(s.p,damp*(.55+.45*(1.-face)));c=mix(c,green.rgb,green.a*near*.85);
    c=mix(c,stained(s,c,wall,1.),near);
  }
  Look o;
  o.colour=c;o.hollow=mix(.45,1.,face)*(1.-.25*band(.72,.88,noise(s.p*52.)))*(1.-near*.28*deep);o.shine=vec3(0.);o.hold=1.;o.soft=1.;
  return o;
}
// Snow as it lies: long soft swells, crusts made by the wind, and grain.
float snowRelief(Spot s){
  vec3 p=s.p;
  float swell=(fbm(vec3(p.x*.9+p.z*.3,p.y*1.4,p.z*1.7),3)-.5)*.055;
  float crust=(ridged(vec3(p.x*2.2-p.z*.7,p.y*3.,p.z*4.3+p.x*1.1),3)-.5)*.0055*band(.35,.7,noise(p*.8+3.));
  float grain=(noise(p*70.)-.5)*.0030+(noise(p*170.)-.5)*.0018+(noise(p*31.)-.5)*.0026;
  float lumps=band(.82,.94,noise(p*13.+8.))*.007;
  return swell+crust+grain+lumps;
}
// Lacquer and foil: the sky above and the dark tree below are mirrored in them, the rim more than the middle.
vec3 gloss(Spot s,vec3 c){
  vec3 look=normalize(vec3(0.,2.3,0.)-s.p);
  float rim=pow(1.-max(dot(s.n,look),0.),3.),up=reflect(-look,s.n).y;
  return c*(.72+.5*band(-.5,.9,s.n.y))*(.94+.12*fbm(s.p*9.,3))+vec3(.20,.215,.235)*band(.15,.75,up)*(.18+.82*rim);
}
vec3 snowColour(Spot s){
  vec3 c=rgb(0xeceef1);
  c*=.965+.05*fbm(s.p*2.3,3);
  c*=.975+.05*noise(s.p*150.);
  return c;
}
`
// relief: height above the model in metres. paint: everything else.
const own={
limestone:`
float relief(Spot s){return stoneRelief(s,vec2(.66,.33),1.,1.);}
Look paint(Spot s){return stonePaint(s,rgb(0x959086),vec2(.66,.33),1.,1.);}
`,
// Stones of the foreground, modelled one by one, see castle/dressed.js: the number holds the stone, the part of
// its face (0 field, 1 and 2 margins, 3 broken) and the distance to its edge.
dressed:`
struct Cut{vec3 r,r2;float zone,edge;};
Cut cut(Spot s){
  float n=floor(s.seed*32767.+.5),code=mod(n,256.),id=floor(n/256.);
  Cut c;c.zone=floor(code/64.);c.edge=(mod(code,64.)+.5)*.0015;c.r=dice(vec3(id,19.,1.));c.r2=dice(vec3(id,23.,2.));return c;
}
bool fresh(Cut c){return c.r2.x>.945;}
// How much of the tool marks the rain has left.
float kept(vec3 p,Cut c){return fresh(c)?1.:.10+.90*band(.40,.66,fbm(p*3.9+c.r.z*9.,3)*.8+noise(p*17.)*.2);}
float marks(Spot s,Cut c){
  vec2 on=onFace(s.p,s.n);
  if(c.zone>.5){
    // The margin: short strokes of the flat chisel straight across it.
    float v=(c.zone<1.5?on.y:on.x)+(noise(s.p*13.)-.5)*.012,f=v/mix(.014,.021,c.r.z)+.9*noise(vec3(v*23.,c.r.x*30.,2.));
    return (1.-band(0.,.30,abs(fract(f)-.5)))*(.45+.55*dice1(vec3(floor(f),c.r.x*90.,4.)))*.5;
  }
  if(fresh(c)){float f=on.x/.0165+.3*noise(s.p*8.);return (1.-band(.0,.34,abs(fract(f)-.5)))*.42;}
  return 1.-tooling(on,c.r,s.p,s.grain);
}
float relief(Spot s){
  Cut c=cut(s);vec3 q=s.p;
  float h=(fbm(q*8.,4)-.5)*.009+(noise(q*68.)-.5)*.0022;
  if(c.zone>2.5)return h+(ridged(q*21.+c.r*9.,4)-.5)*.013+(noise(q*90.)-.5)*.002;
  float age=fresh(c)?.25:1.;
  return h-age*(pitted(q,.040,.10+.45*c.r2.z*c.r2.z)*.0050+pitted(q+3.,.095,.05+.22*c.r.y)*.0070)-marks(s,c)*kept(q,c)*.0042-cracks(onFace(q,s.n),c.r,hair(s.grain))*.0035*age;
}
Look paint(Spot s){
  Cut c=cut(s);float wall=1.-band(.35,.8,abs(s.n.y)),young=fresh(c)?1.:0.;
  // Beds of the quarry: grey beige, grey brown, nearly grey; a few stones are new.
  vec3 base=rgb(0x959086),t=base*mix(.70,1.22,c.r.x);
  t=mix(t,grey(t)*vec3(1.015,1.,.97),.25+.6*band(.35,.9,c.r.y));
  t=mix(t,t*vec3(1.10,.97,.80),.7*band(.66,1.,c.r2.y));t*=mix(1.,.70,band(.80,.95,c.r2.z));
  t=mix(t,rgb(0x9f988a),young*.65);
  vec2 on=onFace(s.p,s.n);t*=.86+.28*fbm(vec3(on.x*3.+c.r.x*40.,on.y*17.,c.r.z*40.),4);
  t*=.78+.44*fbm(s.p*.8,4);
  float m=c.zone>2.5?0.:marks(s,c)*kept(s.p,c),line=c.zone>2.5?0.:cracks(on,c.r,hair(s.grain))*(1.-young),pit=max(pitted(s.p,.040,.10+.45*c.r2.z*c.r2.z),pitted(s.p+3.,.095,.05+.22*c.r.y))*(1.-.8*young);
  // Dirt stays in what is deep, the edges are rubbed pale, close to the joints it is dark again.
  t*=1.-.40*m;t*=1.-.50*pit;t*=1.-.66*line;
  float edge=c.edge+(noise(s.p*34.)-.5)*.010;
  t*=mix(1.,1.17,band(.020,.008,edge)*band(.0,.007,edge)*(1.-young));t*=mix(.62,1.,band(-.002,.006,edge));
  t*=.79+.42*noise(s.p*84.);t*=.90+.20*noise(s.p*165.);
  if(c.zone>2.5)t=mix(t,base*1.12*(.72+.56*fbm(s.p*17.,3)),.55);
  t=stained(s,t,wall,1.);
  float low=wall*band(1.5,.0,s.p.y+1.1*(fbm(s.p*vec3(1.3,.8,1.3)+21.,4)-.5));
  t=mix(t,t*vec3(.50,.515,.46),low*.72);
  vec4 crusts=lichen(s,c.r.y>.7?.12:.02);t=mix(t,crusts.rgb,crusts.a*(1.-young)*(1.-.4*low)*.9);
  // Moss begins in the joints, along a crack and at the foot and spreads from there.
  float place=band(.36,.62,fbm(s.p*1.4+3.,3)),joint=band(.062,.0,edge),foot=band(.36,-.16,s.p.y+.20*(noise(s.p*4.3)-.5)),beside=c.zone>2.5?0.:cracks(on,c.r,.030)*(1.-young);
  float grow=max(low*min(1.,.34*place+.52*joint+.48*foot+.40*beside),.72*band(.020,.002,edge)*place*wall);
  vec4 green=moss(s.p,grow);t=mix(t,green.rgb,green.a*.9);
  Look o;o.colour=t;o.hollow=(1.-.34*m)*(1.-.4*pit)*(1.-.5*line)*mix(.72,1.,band(-.002,.010,edge));o.shine=vec3(0.);o.hold=1.-.75*max(line,.6*pit);o.soft=1.;return o;
}
`,
trim:`
float relief(Spot s){return stoneRelief(s,vec2(1.05,.52),.6,.45);}
Look paint(Spot s){return stonePaint(s,rgb(0xa9a499),vec2(1.05,.52),.6,.55);}
`,
// Rough walls and broken cores of walls: field stones in much mortar.
rubble:`
// Between modelled stones it is only the mortar.
bool mortar(Spot s){return s.made>.5&&s.seed<.2;}
vec3 stones(Spot s){return cells(s.uv*vec2(2.9,4.3)+.35*vec2(noise(s.p*3.),noise(s.p*3.+7.)),.82,3.);}
float relief(Spot s){
  if(mortar(s))return (fbm(s.p*24.,3)-.5)*.012+nearby(s)*((noise(s.p*75.)-.5)*.0042+(noise(s.p*150.)-.5)*.002);
  vec3 c=stones(s);float worn=(noise(s.p*30.)-.5)*.05;
  return band(.02,.16,c.y+worn)*(.040+.030*(c.z-.5))+(fbm(s.p*9.,4)-.5)*.026+(noise(s.p*60.)-.5)*.004;
}
Look paint(Spot s){
  vec3 c=stones(s);float face=band(.03,.09,c.y+(noise(s.p*30.)-.5)*.05);
  vec3 base=rgb(0x7a756b),t=base*(.62+.75*c.z)*(s.made>.5?.7+.6*s.seed:1.);
  if(mortar(s)){
    Look m;m.colour=mix(base*.48,base*.95,band(.5,.72,fbm(s.p*1.7+9.,3)))*(.75+.5*noise(s.p*70.));m.hollow=.75;m.shine=vec3(0.);m.hold=1.;m.soft=1.;
    float near=nearby(s);
    if(near>0.){
      // Lime with coarse sand, dark where it is wet, moss sits in it low down and in patches.
      vec3 lime=mix(rgb(0x443f38),rgb(0x857d6e),band(.42,.70,fbm(s.p*2.3+9.,3)))*(.68+.64*noise(s.p*130.));
      m.colour=mix(m.colour,lime,near);
      vec4 green=moss(s.p,.55+.40*band(1.8,.2,s.p.y));m.colour=mix(m.colour,green.rgb,green.a*near*.9);m.hollow=mix(.75,.68,near);
    }
    return m;
  }
  t=mix(t,grey(t)*vec3(1.),.6*fract(c.z*7.31));
  t=mix(t,t*vec3(1.12,.94,.74),.6*step(.7,fract(c.z*13.7)));
  t*=.78+.44*fbm(s.p*6.,4);t*=.85+.3*noise(s.p*55.);
  t=mix(base*.62*(.7+.6*noise(s.p*40.)),t,face);
  t*=mix(1.,.66,band(.52,.70,fbm(vec3(s.uv.x*2.,s.uv.y*.2,1.),4)));
  Look o;o.colour=t;o.hollow=mix(.5,1.,face);o.shine=vec3(0.);o.hold=1.;o.soft=1.;return o;
}
`,
// Copper sheets with standing seams, dull grey-green, with brown and black where water runs.
copper:`
vec2 sheet(Spot s){return vec2(s.uv.x/.46,s.uv.y/1.5+.5*mod(floor(s.uv.x/.46),2.)+.13*dice1(vec3(floor(s.uv.x/.46),2.,9.)));}
float relief(Spot s){
  vec2 q=sheet(s),f=fract(q);
  float seam=band(.055,.02,min(f.x,1.-f.x))*.022,welt=band(.012,.004,min(f.y,1.-f.y))*.006;
  return max(seam,welt)+(fbm(s.p*2.6,3)-.5)*.018+(noise(s.p*24.)-.5)*.0012;
}
Look paint(Spot s){
  vec2 q=sheet(s),f=fract(q);vec3 r=dice(vec3(floor(q),5.));
  float slope=fbm(vec3(s.uv.x*4.,s.uv.y*.33,s.seed*9.),5),fine=fbm(vec3(s.uv.x*21.,s.uv.y*1.1,4.),3),spots=fbm(s.p*5.,5);
  vec3 green=mix(rgb(0x66786f),rgb(0x7e8d83),band(.45,.75,spots)),brown=mix(rgb(0x4a4238),rgb(0x5b5548),fine),black=rgb(0x2e302d);
  vec3 c=green*(.86+.28*r.x);
  c=mix(c,brown,band(.50,.64,slope*.65+fine*.35)*.85);
  c=mix(c,black,band(.60,.74,slope*.5+spots*.5)*.7);
  c=mix(c,rgb(0x93a197),band(.64,.78,fine*.6+spots*.4)*.5);
  float edge=min(min(f.x,1.-f.x)*.46,min(f.y,1.-f.y)*1.5);
  c*=mix(.55,1.,band(.004,.03,edge));
  c*=.9+.2*noise(s.p*48.);
  Look o;o.colour=c;o.hollow=mix(.65,1.,band(.0,.035,edge));o.shine=vec3(0.);o.hold=.8;o.soft=1.;return o;
}
`,
lead:`
float relief(Spot s){float x=fract(s.uv.x/.6);return band(.05,.02,min(x,1.-x))*.02+(fbm(s.p*3.,3)-.5)*.016;}
Look paint(Spot s){
  vec3 c=rgb(0x5a6068)*(.75+.5*fbm(vec3(s.uv.x*5.,s.uv.y*.5,1.),4));
  c=mix(c,rgb(0x868a8c),band(.60,.75,fbm(s.p*6.,4))*.5);c*=.92+.16*noise(s.p*60.);
  Look o;o.colour=c;o.hollow=1.;o.shine=vec3(0.);o.hold=.8;o.soft=1.;return o;
}
`,
// Old oak: grain along the piece, cracks, grey where the weather gets.
oak:`
float grainy(Spot s){
  vec3 q=vec3(s.own.x*34.,s.own.y*1.7,s.own.z*34.)+s.seed*50.;
  q.xz+=2.4*(noise(vec3(s.own.x*5.,s.own.y*1.1,s.own.z*5.)+s.seed*31.)-.5);
  return fbm(q,4);
}
float relief(Spot s){
  float g=grainy(s),crack=band(.60,.67,noise(vec3(s.own.x*17.,s.own.y*.8,s.own.z*17.)+s.seed*77.));
  return g*.0045-crack*.006*band(.45,.6,noise(vec3(0.,s.own.y*1.4,s.seed*9.)));
}
Look paint(Spot s){
  float g=grainy(s),crack=band(.61,.66,noise(vec3(s.own.x*17.,s.own.y*.8,s.own.z*17.)+s.seed*77.))*band(.45,.6,noise(vec3(0.,s.own.y*1.4,s.seed*9.)));
  vec3 c=mix(rgb(0x2f251b),rgb(0x5d4a38),band(.3,.72,g))*(.75+.5*s.seed);
  c=mix(c,rgb(0x6d675d),(.25+.35*s.open)*band(.4,.75,fbm(s.p*3.,4)));
  c*=1.-.65*crack;c*=.9+.2*noise(vec3(s.own.x*150.,s.own.y*7.,s.own.z*150.));
  Look o;o.colour=c;o.hollow=1.-.4*crack;o.shine=vec3(0.);o.hold=.9;o.soft=1.;return o;
}
`,
iron:`
float relief(Spot s){return (fbm(s.p*16.,3)-.5)*.004;}
Look paint(Spot s){
  vec3 c=rgb(0x25262a)*(.7+.6*noise(s.p*30.));
  c=mix(c,rgb(0x4a3225),band(.58,.74,fbm(s.p*11.,4))*.6);
  Look o;o.colour=c;o.hollow=1.;o.shine=vec3(0.);o.hold=.7;o.soft=1.;return o;
}
`,
// Leaded panes. By day they are dark and each mirrors another piece of the sky; the light of the room
// is uneven: brighter low in the middle, dimmer at the sides, with the dark of beams and people's things.
glass:`
uniform vec4 windows[160];
uniform int panes;
// made 0: panes and lead are drawn here, 1: every pane is modelled, 2: bulbs of the fir.
vec2 pane(Spot s){return s.uv/vec2(.135,.19);}
vec3 chance(Spot s){return s.made>.5?dice(vec3(floor(s.seed*4096.),5.,9.)):dice(vec3(floor(pane(s)),s.seed*90.));}
float relief(Spot s){
  if(s.made>1.5)return 0.;
  vec3 r=chance(s);float waves=(noise(s.p*14.)-.5)*.0025;
  if(s.made>.5)return waves+dot(s.uv,r.xy-.5)*.07;
  vec2 f=fract(pane(s));float lead=min(min(f.x,1.-f.x)*.135,min(f.y,1.-f.y)*.19);
  return band(.009,.004,lead)*.006+dot(f-.5,r.xy-.5)*.010+waves;
}
Look paint(Spot s){
  Look o;o.hollow=1.;o.hold=0.;o.soft=.6;
  if(s.made>1.5){o.colour=rgb(0x8d8676);o.shine=vec3(1.,.56,.21)*1.7;return o;}
  vec2 f=fract(pane(s));float lead=s.made>.5?1.:band(.0045,.0075,min(min(f.x,1.-f.x)*.135,min(f.y,1.-f.y)*.19));
  vec3 r=chance(s),c=mix(rgb(0x262b31),rgb(0x4d565f),r.x*r.x)*(.8+.4*noise(s.p*9.));
  // The room behind: lamps of about 2400 K, never even, with the dark of beams and people's things.
  float room=.80+.40*fbm(s.p*vec3(.9,.7,.9),3),tint=.70+.55*r.y;
  // Dim uprights and beams of the hall behind, blurred by the old glass.
  float things=1.-.38*band(.54,.66,noise(vec3(s.uv.x*1.5,s.uv.y*.22,floor(s.p.z*.1))))-.22*band(.58,.70,noise(vec3(s.uv.x*.35,s.uv.y*1.4,9.)));
  // Brighter in the middle of the window. at: middle, half its size.
  float nearest=9.;
  // In a lantern the flame itself shows through its old glass: a small bright tongue, a soft shine about it.
  float flame=0.,lamp=0.;
  vec3 eye=vec3(0.,2.3,0.),way=normalize(s.p-eye);
  for(int i=0;i<panes;i++){
    if(windows[i].w>.3){nearest=min(nearest,length(s.p-windows[i].xyz)/windows[i].w);continue;}
    if(length(s.p-windows[i].xyz)>.55)continue;
    vec3 to=windows[i].xyz-vec3(0.,.05,0.)-eye,off=eye+way*dot(to,way)-(eye+to);
    off.x+=(noise(s.p*23.)-.5)*.012;
    float y=off.y/.062,wide_=.021*sqrt(max(0.,1.-y*y))*(y>0.?1.-.45*y:1.);
    lamp=1.;
    flame=max(flame,1.5*band(1.15,.75,length(off.xz)/max(wide_,.0005))*step(abs(y),1.)+.95*exp(-length(off*vec3(1.,.62,1.))/.075));
  }
  room*=mix(1.12,.56,band(.15,1.45,nearest));
  vec3 warm=mix(mix(vec3(1.,.47,.14),vec3(1.,.60,.27),r.z),vec3(1.,.64,.34),band(.80,1.,r.x)*.7);
  o.colour=mix(rgb(0x1f2124),c,lead);
  o.shine=warm*room*tint*things*.98*lead*(.90+.20*noise(s.p*26.));
  if(lamp>.5)o.shine=mix(vec3(1.,.55,.20),vec3(1.,.80,.52),band(.9,1.6,flame))*(.30+flame)*(.88+.24*noise(s.p*vec3(31.,9.,31.)));
  return o;
}
`,
dark:`
float relief(Spot s){return 0.;}
Look paint(Spot s){Look o;o.colour=rgb(0x15161a)*(.7+.6*noise(s.p*4.));o.hollow=1.;o.shine=vec3(0.);o.hold=0.;o.soft=1.;return o;}
`,
snow:`
float relief(Spot s){return snowRelief(s);}
Look paint(Spot s){Look o;o.colour=snowColour(s);o.hollow=1.;o.shine=vec3(0.);o.hold=0.;o.soft=1.;return o;}
`,
// The snow of the courtyard. Trails of feet cross it; the steps are single prints with a thrown up rim.
ground:`
uniform vec4 trails[32];      // pieces of ways: x, z -> x, z
uniform vec4 tread[32];       // length before the piece, how many people, 0, 0
uniform int ways;
// A boot: longer than wide, heel and toe. x across, y along, metres.
float boot(vec2 q){
  float toe=length((q-vec2(0.,.055))/vec2(.052,.085))-1.,heel=length((q+vec2(0.,.085))/vec2(.041,.052))-1.;
  return min(toe*.052,heel*.041);
}
// Height of prints and how much the snow is trodden down.
vec2 steps(Spot s){
  float deep=0.,worn=0.;
  for(int i=0;i<ways;i++){
    vec4 w=trails[i];vec2 to=w.zw-w.xy;float len=length(to);vec2 e=to/len,d=s.p.xz-w.xy;
    float along=dot(d,e),side=dot(d,vec2(-e.y,e.x));
    if(along<-.4||along>len+.4||abs(side)>1.5)continue;
    float total=along+tread[i].x;
    worn=max(worn,band(.55,.10,abs(side)+.28*(noise(vec3(s.p.xz*1.7,2.))-.5))*tread[i].w);
    for(int k=0;k<int(tread[i].y);k++){
      float own=float(k),lane=(own-.5*(tread[i].y-1.))*.34+.12*sin(total*.7+own*2.);
      float stride=.66+.05*own,at=total/stride+own*.37,n=floor(at);
      for(int j=-1;j<=1;j++){
        float m=n+float(j);vec3 r=dice(vec3(m,own,float(i)+40.));
        float foot=mod(m,2.)*2.-1.;
        vec2 q=vec2(side-lane-foot*.105-(r.x-.5)*.07,(at-m-.5)*stride-(r.y-.5)*.09);
        float a=foot*.12+(r.z-.5)*.3,c=cos(a),si=sin(a);q=vec2(q.x*c-q.y*si,q.x*si+q.y*c);
        if(tread[i].z>0.)q.y=-q.y;
        float b=boot(q)+(noise(s.p*45.)-.5)*.012;
        deep=min(deep,-.058*band(.012,-.016,b));
        deep=max(deep,deep+.016*band(.05,.012,abs(b-.018))*step(-.02,deep));
      }
    }
  }
  return vec2(deep,worn);
}
float relief(Spot s){vec2 t=steps(s);return snowRelief(s)*(1.-.35*t.y)+t.x+t.y*(fbm(s.p*7.,4)-.5)*.055;}
Look paint(Spot s){
  vec2 t=steps(s);vec3 c=snowColour(s);
  // Trodden snow is greyer, with a little grit.
  c*=mix(1.,.90,t.y)*mix(1.,.93,band(-.01,-.05,t.x));
  c=mix(c,c*rgb(0xc8c2b8),t.y*band(.60,.80,fbm(s.p*9.,4))*.5);
  Look o;o.colour=c;o.hollow=mix(1.,.72,band(-.004,-.05,t.x));o.shine=vec3(0.);o.hold=0.;o.soft=1.;return o;
}
`,
// Needles: dark, a little grey green, the young ends lighter, the inner ones brown.
needle:`
float relief(Spot s){return 0.;}
Look paint(Spot s){
  vec3 c=mix(rgb(0x212b23),rgb(0x3b483a),s.seed*.6+.4*noise(s.p*2.2));
  c=mix(c,rgb(0x4a3e2b),band(.93,.99,dice1(vec3(s.seed*997.,3.,1.)))*.6);
  c*=.8+.4*noise(s.p*23.);
  Look o;o.colour=c;o.hollow=1.;o.shine=vec3(0.);o.hold=.55;o.soft=1.;return o;
}
`,
bark:`
float plates(Spot s){vec3 q=vec3(s.own.x*15.,s.own.y*4.2,s.own.z*15.)+3.*noise(s.own*4.);return ridged(q,4);}
float relief(Spot s){return plates(s)*.022;}
Look paint(Spot s){
  float g=plates(s);vec3 c=mix(rgb(0x241c16),rgb(0x635244),band(.35,.85,g));
  c=mix(c,rgb(0x6d6c62),band(.60,.72,fbm(s.p*5.,4))*.4);c*=.85+.3*noise(s.p*60.);
  Look o;o.colour=c;o.hollow=mix(.5,1.,band(.3,.7,g));o.shine=vec3(0.);o.hold=.9;o.soft=1.;return o;
}
`,
// The stone gargoyles: one block of grey stone without joints, worn smooth, with lichen and dark runs.
// The number says how hollow the place is: .5 even, more in folds, less on edges, see castle/clay.js.
statue:`
// The claw chisel: bundles of fine furrows, every bundle goes its own way; the weather has left some of them.
float claw(vec3 p){
  vec3 r=dice(p*7.5+1.1*vec3(noise(p*5.),noise(p*5.+19.),noise(p*5.+43.)))-.5;
  float v=dot(p,normalize(r+vec3(.001,.35,0.)))/.0165+.5*noise(p*19.);
  return (1.-band(0.,.36,abs(fract(v)-.5)))*band(.44,.66,fbm(p*3.3+9.,3))*(.4+.6*noise(p*27.));
}
// Two old cracks right through the body.
float split(vec3 p,float grain){
  vec2 q=p.xy+vec2(.3,.2)*p.z;
  return max(cracks(q,vec3(.12,.30,.80),hair(grain)),cracks(q+.4,vec3(.55,.07,.02),hair(grain)));
}
float holes(vec3 p){return max(pitted(p,.052,.24),.6*pitted(p+5.,.023,.30));}
float relief(Spot s){
  vec3 p=s.p;float even=1.-band(.12,.6,abs(s.seed*2.-1.));
  return (fbm(p*15.,4)-.5)*.0065+(noise(p*92.)-.5)*.0015-holes(p)*.0055-claw(p)*.0013*even-split(p,s.grain)*.0035;
}
Look paint(Spot s){
  vec3 p=s.p;float deep=s.seed*2.-1.,up=s.n.y;
  vec3 c=rgb(0x8f8d86)*(.74+.52*fbm(p*2.4,5));
  c=mix(c,c*vec3(1.09,.98,.83),band(.45,.7,noise(p*1.9+4.)));
  // Dark water runs down the sides, soot sits in the folds, the edges are rubbed pale.
  c*=mix(1.,.55,band(.50,.66,fbm(vec3(p.x*9.,p.y*.8,p.z*9.),4))*(1.-band(.3,.8,up)));
  c=mix(c,rgb(0x33312b)*(.8+.4*noise(p*50.)),band(.06,.75,deep)*.80);
  c*=mix(1.,1.36,band(.08,.55,-deep)*(.55+.45*noise(p*23.)));
  float line=split(p,s.grain),pit=holes(p);
  c*=1.-.15*claw(p);c*=1.-.45*pit;c*=1.-.62*line;
  c*=.79+.42*noise(p*82.);c*=.91+.18*noise(p*170.);
  vec4 crusts=lichen(s,.06+.05*up);c=mix(c,crusts.rgb,crusts.a*.85*(1.-band(.2,.6,deep)));
  vec4 green=moss(p,.60*band(.15,.6,deep)+.45*band(1.75,1.2,p.y));c=mix(c,green.rgb,green.a*.75);
  Look o;o.colour=c;o.hollow=(1.-.45*band(.05,.8,deep))*(1.-.35*pit)*(1.-.4*line);o.shine=vec3(0.);o.hold=.5;o.soft=1.;return o;
}
`,
silver:`
float relief(Spot s){return 0.;}
Look paint(Spot s){Look o;o.colour=gloss(s,rgb(0xaeb2b6));o.hollow=1.;o.shine=vec3(0.);o.hold=.25;o.soft=1.;return o;}
`,
berry:`
float relief(Spot s){return 0.;}
Look paint(Spot s){Look o;o.colour=gloss(s,rgb(0x5e2429));o.hollow=1.;o.shine=vec3(0.);o.hold=.25;o.soft=1.;return o;}
`,
teal:`
float relief(Spot s){return 0.;}
Look paint(Spot s){Look o;o.colour=gloss(s,rgb(0x2c474b));o.hollow=1.;o.shine=vec3(0.);o.hold=.25;o.soft=1.;return o;}
`,
ribbon:`
float relief(Spot s){return (noise(s.p*30.)-.5)*.002;}
Look paint(Spot s){Look o;o.colour=rgb(0x8f7848)*(.72+.5*noise(s.p*26.));o.hollow=1.;o.shine=vec3(0.);o.hold=.2;o.soft=1.;return o;}
`,
// Old brass: brown in the hollows and where rain runs, a little green, only the edges are still rubbed bright.
brass:`
float relief(Spot s){return (noise(s.p*70.)-.5)*.0008;}
Look paint(Spot s){
  float worn=fbm(s.p*11.,4);
  vec3 c=mix(rgb(0x2b2419),rgb(0x625336),band(.30,.66,worn));
  c=mix(c,rgb(0x83724a),band(.60,.74,worn)*.5);
  c=mix(c,rgb(0x4d574a),band(.56,.70,fbm(s.p*17.+5.,4))*.5);c*=.82+.36*noise(s.p*90.);
  Look o;o.colour=c;o.hollow=mix(.7,1.,band(.3,.6,worn));o.shine=vec3(0.);o.hold=.2;o.soft=1.;return o;
}
`,
// Mountains and boulders: beds and cracks; the snow of render.js lies on what is not too steep.
// Frosted glass of the snowflake: milky, a little cloudy, with fine ice in it. Its light comes from inside, at run time.
frost:`
float relief(Spot s){return (noise(s.p*55.)-.5)*.0012+(ridged(s.p*24.,3)-.5)*.0010;}
Look paint(Spot s){
  float ice=ridged(s.p*19.,4);
  vec3 c=mix(rgb(0xa9b2b8),rgb(0xd8dcdd),band(.35,.8,ice))*(.88+.2*noise(s.p*70.));
  Look o;o.colour=c;o.hollow=1.;o.shine=vec3(0.);o.hold=0.;o.soft=.8;return o;
}
`,
rock:`
float size1(Spot s){return s.grain>.12?.022:1.;}
float relief(Spot s){
  float k=size1(s);vec3 q=s.p*k;q.y+=.35*fbm(q*.6,3)*q.x*.2;
  return ((ridged(q*vec3(.9,1.6,.9),6)-.5)*.42+(ridged(q*4.1+3.,5)-.5)*.13)/k*(k<.5?.42:.35);
}
Look paint(Spot s){
  float k=size1(s);vec3 q=s.p*k;
  float beds=fbm(vec3(q.x*.5,q.y*5.+fbm(q*.7,3)*3.,q.z*.5),5),g=ridged(q*vec3(.9,1.6,.9),6);
  vec3 c=mix(rgb(0x3f4146),rgb(0x7d7c7b),band(.3,.7,beds));c*=.7+.6*fbm(q*3.,5);
  c=mix(c,c*vec3(1.1,.98,.85),noise(q*.8+7.));c*=mix(.6,1.,band(.35,.6,g));
  // Snow fills the gullies and lies on the ledges, the steep ribs between them are bare and dark.
  float far_=k<.5?1.:.2;
  float ledge=band(.54,.68,fbm(vec3(q.x*.8,q.y*9.+fbm(q*.9,3)*5.+q.x*1.3,q.z*.8)+4.,4));
  float gully=band(.60,.82,ridged(vec3(q.x*2.6+fbm(q*1.3,3)*1.6,q.y*.6,q.z*2.6)+9.,5));
  c*=mix(1.,.62+.75*fbm(vec3(q.x*2.1,q.y*.8,q.z*2.1)+3.,4),far_);
  Look o;o.colour=c;o.hollow=mix(.55,1.,band(.35,.6,g));o.shine=vec3(0.);
  o.hold=1.+far_*(.65*ledge+.9*gully+1.1*(fbm(q*4.3+2.,5)-.55));
  o.soft=1.;return o;
}
`,
forest:`
float relief(Spot s){return (noise(s.p*2.1)-.5)*.5*min(1.,s.grain*8.)+(noise(s.p*6.)-.5)*.10;}
Look paint(Spot s){
  vec3 c=mix(rgb(0x1d261f),rgb(0x36433a),s.seed*.5+.5*noise(s.p*.4));c*=.6+.8*noise(s.p*3.3);
  Look o;o.colour=c;o.hollow=.6+.4*noise(s.p*3.3);o.shine=vec3(0.);o.hold=.7;o.soft=1.;return o;
}
`,
ice:`
float relief(Spot s){return (fbm(s.p*5.,4)-.5)*.02+(ridged(s.p*vec3(9.,2.5,9.),3)-.5)*.008;}
Look paint(Spot s){
  float white=band(.45,.68,fbm(s.p*4.,5)),crack=band(.90,.97,ridged(s.p*3.3,3));
  vec3 c=mix(rgb(0x87949a),rgb(0xc9d0d3),white);c=mix(c,rgb(0xe6eaec),crack*.7);c*=.92+.16*noise(s.p*50.);
  Look o;o.colour=c;o.hollow=1.;o.shine=vec3(0.);o.hold=.7;o.soft=1.;return o;
}
`,
dial:`
float relief(Spot s){return (fbm(s.p*4.,3)-.5)*.006;}
Look paint(Spot s){
  vec3 c=rgb(0x202c42)*(.75+.5*fbm(s.p*3.,4));c=mix(c,rgb(0x4a4f55),band(.60,.75,fbm(vec3(s.p.x*6.,s.p.y*.9,s.p.z*6.),4))*.4);
  Look o;o.colour=c;o.hollow=1.;o.shine=vec3(0.);o.hold=.2;o.soft=1.;return o;
}
`
}
export const skins=own
// Mean colours for the light that is thrown back once, straight light.
export const mean={frost:[.50,.54,.56],limestone:[.29,.26,.20],trim:[.40,.36,.29],rubble:[.17,.16,.13],copper:[.11,.15,.12],lead:[.10,.11,.13],oak:[.06,.04,.03],iron:[.02,.02,.02],
  glass:[.04,.05,.06],dark:[.01,.01,.01],snow:[.83,.84,.86],ground:[.80,.81,.83],needle:[.025,.04,.025],bark:[.07,.05,.03],statue:[.22,.22,.2],silver:[.45,.47,.5],
  berry:[.14,.02,.03],teal:[.03,.08,.09],ribbon:[.33,.22,.07],rock:[.12,.12,.13],forest:[.03,.04,.03],ice:[.4,.47,.5],dial:[.02,.03,.06],
  brass:[.10,.07,.03],dressed:[.29,.26,.21]}
