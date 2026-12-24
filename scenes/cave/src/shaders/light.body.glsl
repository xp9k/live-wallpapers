
vec3 geometryPosition=-vViewPosition;
vec3 geometryNormal=normal;
vec3 geometryViewDir=normalize(vViewPosition);
vec3 geometryClearcoatNormal=vec3(0.);
#ifdef USE_CLEARCOAT
geometryClearcoatNormal=clearcoatNormal;
#endif
vec3 faced=inverseTransformDirection(geometryNormal,viewMatrix);
vec3 viewer=inverseTransformDirection(geometryViewDir,viewMatrix);
vec3 inner=diffuseColor.rgb*through*RECIPROCAL_PI;
IncidentLight directLight;
if(bodyLight.g>1e-5){
  float facing=dot(faced,body);
  vec3 plain=inverseTransformDirection(nonPerturbedNormal,viewMatrix);
  bool behind=dot(plain,body)<=0.;
  if(facing>0.&&!behind||through.g>0.){
    float share=beamAt(litAt,behind?-plain:plain,1.-abs(dot(plain,body)));
    if(share>0.){
      directLight.direction=normalize((viewMatrix*vec4(body,0.)).xyz);
      directLight.color=bodyLight*share;
      directLight.visible=true;
      if(!behind)RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
      reflectedLight.directDiffuse+=inner*bodyLight*share*max(-facing,0.);
    }
  }
}
float open;
vec3 seen;
if(moving>.5)seen=gatherMoving(open).xyz;else seen=gather(open).xyz;
// Bounced light, a little in front of the surface so that no probe behind it is asked.
vec3 stand=litAt+faced*.16;
vec4 pr=probe(stand,0.),pg=probe(stand,1.),pb=probe(stand,2.);
vec3 bounce=vec3(fromProbe(pr,faced),fromProbe(pg,faced),fromProbe(pb,faced));
// Light that enters a bright nook leaves it brighter and more coloured than a dark one.
vec3 tint=material.diffuseColor;
vec3 nook=max(vec3(open),((open*(2.0404*tint-.3324)+(-4.7951*tint+.6417))*open+(2.7552*tint+.6903))*open);
// Rock beside the hole keeps its texture, and its light has touched the warm stone of the throat.
float lip=smoothstep(2.3,3.9,litAt.y),falls=max(dot(faced,seen),0.);
vec3 iblIrradiance=bounce*nook+1.25*skyHole*falls*mix(vec3(1.),vec3(.80,.76,.70)/(1.+.45*skyHole.g*falls),lip);
reflectedLight.indirectDiffuse+=inner*(skyHole*max(-dot(faced,seen),0.)+nook*vec3(fromProbe(pr,-faced),fromProbe(pg,-faced),fromProbe(pb,-faced)));
// Reflections: the room from the probes, and the bright hole as an oval lamp.
vec3 ray=reflect(-viewer,faced);
vec4 toRay=vec4(.3183,vec3(.4775)*ray);
vec3 radiance=max(vec3(dot(pr,toRay),dot(pg,toRay),dot(pb,toRay)),vec3(0.))*clamp(pow(saturate(dot(faced,viewer))+open,exp2(-16.*material.roughness-1.))-1.+open,0.,1.);
vec3 clearcoatRadiance=radiance;
float force=length(seen);
if(force>1e-4){
  vec3 to=hole-litAt;
  vec3 hit=ray.y>.02?ray*(to.y/ray.y):to+vec3(ray.x,0.,ray.z)*9.;
  vec2 off=(hit-to).xz/holeRadius;
  off/=max(1.,length(off));
  vec3 aim=to+vec3(off.x*holeRadius.x,0.,off.y*holeRadius.y);
  float reach=length(aim),alpha=pow2(material.roughness);
  float wide=saturate(alpha+.35*holeRadius.x/reach);
  directLight.direction=normalize((viewMatrix*vec4(aim/reach,0.)).xyz);
  float nl=saturate(dot(geometryNormal,directLight.direction));
  vec3 lamp=skyHole*force*nl;
  reflectedLight.directSpecular+=lamp*pow2(alpha/wide)*BRDF_GGX(directLight.direction,geometryViewDir,geometryNormal,material);
  #ifdef USE_SHEEN
  sheenSpecularDirect+=lamp*BRDF_Sheen(directLight.direction,geometryViewDir,geometryNormal,material.sheenColor,material.sheenRoughness);
  #endif
  #ifdef USE_CLEARCOAT
  float coat=pow2(material.clearcoatRoughness);
  clearcoatSpecularDirect+=skyHole*force*saturate(dot(geometryClearcoatNormal,directLight.direction))*pow2(coat/saturate(coat+.35*holeRadius.x/reach))*BRDF_GGX_Clearcoat(directLight.direction,geometryViewDir,geometryClearcoatNormal,material);
  #endif
}
for(int i=0;i<12;i++){
  vec4 s=sparks[i];
  if(s.w<=0.)continue;
  vec3 to=s.xyz-litAt;
  float near=dot(to,to),nl=dot(faced,to)*inversesqrt(near);
  if(near>.5)continue;
  vec3 e=sparkColour*s.w*.4*pow2(1.-near*2.)/(near+.004);
  reflectedLight.directDiffuse+=e*(material.diffuseColor*RECIPROCAL_PI*max(nl,0.)+inner*max(-nl,0.))*open;
}
