// Material maps packed from the reef picture src/assets/environment/lagoon.png:
// zones.png and normal-roughness-ao.png in src/assets/textures. Run after the picture changes.
const fs = require('node:fs')
const path = require('node:path')
const { PNG } = require('pngjs')
process.chdir(path.resolve(__dirname,'../../src'))
// Pack bathymetry and the masks used by the projection mesh.
const {width:w,height:h,data} = PNG.sync.read(fs.readFileSync('assets/environment/lagoon.png'))
const mask = new PNG({width:w,height:h}), relief = new PNG({width:w,height:h})
const clamp = x => Math.max(0, Math.min(1,x))
const ramp = (a,b,x) => clamp((x-a)/(b-a))
const light = i => data[Math.max(0,Math.min(data.length-4,i))+1]/255
const shore = [[0,.506],[.05,.528],[.153,.54],[.21,.565],[.32,.57],[.36,.578],[.42,.567],[.49,.554],[.57,.547],[.664,.545],[.73,.568],[.8,.56],[.91,.533],[.955,.501],[1,.496]]
for(let x=0;x<w;x++){
  const u=x/w, j=Math.max(1,shore.findIndex(p=>p[0]>=u))
  const [a,b]=shore[j-1], [c,d]=shore[j]
  const edge=b+(d-b)*(u-a)/(c-a)
  for(let y=0;y<h;y++){
    const v=y/h,i=(y*w+x)*4,r=data[i],g=data[i+1],blue=data[i+2]
    const water=Math.max(ramp(edge,edge-.02,v),ramp(edge+.025,edge,v)*ramp(0,34,blue-g)*ramp(32,112,blue-r))
    const sand=ramp(.564,.609,v)*ramp(.42,.31,Math.abs(u-.386))*ramp(33,8,Math.abs(g-blue))*ramp(99,165,g)*ramp(95,42,g-r)
    mask.data.set([water*255,sand*255,0,255],i)
    const l=light(i)
    relief.data.set([128+85*(light(i-4)-light(i+4)),128+85*(light(i+4*w)-light(i-4*w)),210-l*110,155+100*ramp(.04,.57,l)],i)
  }
}
fs.writeFileSync('assets/textures/zones.png',PNG.sync.write(mask))
fs.writeFileSync('assets/textures/normal-roughness-ao.png',PNG.sync.write(relief))
