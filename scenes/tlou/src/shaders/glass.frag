vec2 grime=texture2D(dirt,st).rg;
vec2 fold=min(border.xz,border.yw);
float brink=min(fold.x,fold.y);
// The last painter ran over the edge of the glass, rain has gnawed at his line.
vec2 bent=st*2.7+vec2(.13,.41);
float run=.011*texture2D(dirt,bent).r-.0032+.004*texture2D(dirt,bent*3.1).g;
float smear=1.-smoothstep(run-.0005,run+.0005,brink);
density=clamp(grime.r*(.18+.42*grime.r)+grime.g*.5,0.,.9);
density=mix(density,.97,smear);
vec3 paint=vec3(.52,.49,.36)*(.45+.55*(1.-smoothstep(run-.0018,run,brink)))*(1.-.4*texture2D(dirt,bent*4.).r);
diffuseColor.rgb=mix(vec3(.50,.49,.42),paint,smear);
// A broken edge is green and dark; here and there a facet flashes.
if(edge>.5){
  float flash=smoothstep(.55,.75,texture2D(dirt,st*5.3).r+texture2D(dirt,st*17.).g);
  density=.55+.3*flash;
  diffuseColor.rgb=mix(vec3(.008,.022,.014),vec3(.30,.42,.34),flash);
}
