// The colour of a leaf: veins, uneven green, yellowing and brown dry tips, brown scaly stems.
{
float ownLeaf=fract(sin(vLeaf.w*127.1+vTint.g*311.7)*43758.5);
float blade=vLeaf.y;
float mid=exp(-pow(vVein.y*9.,2.));
float ribs=.5+.5*sin((vVein.x*1.-abs(vVein.y)*.55)*34.);
float seen=1.-smoothstep(.25,.7,fwidth(vVein.x)*34.);
vec3 leaf=vTint*(.82+.36*ownLeaf);
leaf*=1.+mid*.35*seen+(ribs-.5)*.22*seen;
leaf*=mix(1.,.72,smoothstep(.45,1.,abs(vVein.y))*seen);
// Old leaves dry from the ends of the pinnae and of the frond.
float dry=smoothstep(1.17-vVein.z,1.45-vVein.z,vLeaf.z*.55+vLeaf.x*.35+vVein.x*.2+(ownLeaf-.5)*.5);
leaf=mix(leaf,leaf*vec3(1.9,1.3,.8),smoothstep(0.,.5,dry)*.8);
leaf=mix(leaf,vec3(.112,.070,.032)*(.6+.8*ownLeaf),smoothstep(.45,1.,dry));
vec3 stem=mix(vec3(.05,.028,.014),vTint*vec3(1.35,1.05,.9),smoothstep(.05,.55,vLeaf.x)*(1.-vVein.z*.6));
diffuseColor.rgb=mix(stem,leaf,blade);
}
