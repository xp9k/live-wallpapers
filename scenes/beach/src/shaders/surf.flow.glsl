// What the crests do to the water around them, and the two layers of the current.
uniform sampler2D surfUnder; // xy half the difference between the upper and the lower flow (towards +x, out to sea), z sand in suspension, w speed of the turbulence
vec4 flowAt(vec2 at){return textureLod(surfUnder,at/vec2(last+1),0.);}
// White water in cell c at the place q: x how much, y its speed towards shore, z the blow of a lip that lands here now, w opposed streams.
vec4 whiteAt(ivec2 c,vec2 q){
  int column_=c.x;
  // A sheet that runs up over thin water or against the backwash tumbles at its edge, also without a crest.
  ivec2 n=ivec2(0,int(ceil(.22/surfGrid.x)));
  vec4 behind=cell(c+n),before=cell(c-n);
  float drop=behind.x+ground(c+n)-before.x-ground(c-n),closing=before.z-behind.z;
  float thin=1.-smoothstep(.004,.03,before.x);
  float edge=smoothstep(mix(.25,.10,thin),mix(.8,.45,thin),closing)*smoothstep(.010,.04,drop)*(1.-smoothstep(.07,.18,before.x))*smoothstep(.05,.3,-behind.z);
  vec4 sum=vec4(edge,1.06*max(0.,-behind.z),0.,edge*smoothstep(.03,.3,before.z)*smoothstep(.004,.02,before.x));
  for(int k=0;k<CRESTS;k++){
    Crest w=crestOf(column_,k);
    float d=-q.y-w.s; // behind the front, towards the sea
    if(w.life<=0.||abs(d)>3.)continue;
    // The blow starts where the lip lands. The roller then covers the front and its back.
    float reach=w.contact*exp(-max(0.,w.tau)*.25),size=max(.12,w.height);
    // A small wave only spills and takes in little air.
    float body=smoothstep(.05,.42,w.height)*w.roller*smoothstep(-reach-.5*size,-reach+.1,d)*(1.-smoothstep(.6*size,1.6*size+.25,d))*w.life*smoothstep(-.1,.8,w.tau);
    float place_=(d+w.contact)/(.12+.55*size),blow=exp(-place_*place_)*smoothstep(0.,.25,w.tau)*(1.-smoothstep(1.1,2.6,w.tau))*w.life*smoothstep(.06,.2,w.height);
    float meet=w.clash*w.life*exp(-d*d/(.02+.25*size*size));
    if(body+blow>sum.x+sum.z)sum.y=w.speed;
    sum.xzw=max(sum.xzw,vec3(body,blow,meet));
  }
  return sum;
}
// Eddies turn the surface where it is stirred, from half a metre to some metres wide. They have no sources, so they
// only draw the foam out. About 1 at most, axes of the tank. Rates are whole hundredths, see wind.js.
vec2 eddies(vec2 q,float t){
  q+=.18*sin(q.yx*vec2(1.9,1.4)+vec2(.31,-.27)*t);
  const vec4 k[6]=vec4[6](vec4(1.3,2.1,.42,0.),vec4(-2.7,1.2,.57,1.9),vec4(3.9,2.4,-.83,4.1),vec4(-1.7,5.3,.94,2.6),vec4(6.9,-1.9,1.21,5.2),vec4(4.4,7.7,-1.37,.8));
  vec2 sum=vec2(0.);
  for(int i=0;i<6;i++)sum+=vec2(k[i].y,k[i].x)*vec2(1.,-1.)*cos(dot(k[i].xy,q)+k[i].z*t+k[i].w)/pow(length(k[i].xy),1.25);
  return sum*vec2(.42,-.42);
}
