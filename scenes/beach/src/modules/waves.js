// The swell where it enters the simulated surf, on the line s = area.far. The surf is driven by
// it, and out at sea the water continues the same waves with their own lengths. Rates are whole
// hundredths, see wind.js. kx: turns of the phase along the shore, radians per metre; the
// near rates beat, so that the waves come in sets. Their significant height is .45 m.
export const train=[
  [.78,.035,-.031,.4],[.87,.05,.022,2.1],[.98,.075,-.012,5.3],[1.05,.085,.034,1.2],
  [1.13,.07,-.047,3.7],[1.22,.05,.058,.9],[1.36,.035,-.083,4.4],[1.51,.025,.097,2.8]
].map(([rate,height,kx,phase])=>({rate,height,kx,phase}))
// trainAt: height of the swell on that line, metres.
export const swellGLSL=`
const vec4 train[${train.length}]=vec4[](${train.map(w=>`vec4(${[w.rate,w.height,w.kx,w.phase].map(v=>v.toFixed(4)).join(',')})`).join(',')});
float trainAt(float x,float t){float sum=0.;for(int i=0;i<${train.length};i++)sum+=train[i].y*cos(train[i].x*t+train[i].z*x+train[i].w);return breeze.z*sum;}
`
