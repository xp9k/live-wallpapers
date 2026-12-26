// A summer wind from the left that strengthens in gusts travelling over the station. One field in
// JavaScript and GLSL for everything that the air moves, in pixels of the painting. All rates are
// whole hundredths, so the field returns after "period" seconds without a jump: a clock that runs
// for days would be too coarse for the video card.
export const period=200*Math.PI
// Strength of the gust at a point: about .3 in a lull, 1.5 in a squall, mean .8. The fronts of the
// squalls cross the picture in about five seconds, one after another, never quite the same.
export function gust(x,y,t){
  const a=x*.0044-y*.0012,b=x*.0011+y*.0052
  const front=.5+.5*Math.sin(t*1.1-a+.9*Math.sin(t*.23+b)+.6*Math.sin(t*.41+1.3)),wave=.5+.5*Math.sin(t*2.3-a*1.8+1.2*Math.sin(b*1.6+t*.17)+.7)
  return .34+.78*front*front*(.65+.35*Math.sin(t*.29+1.9))+.3*wave+.08*Math.sin(t*5.1-a*3.4-b*2.7)
}
export const airflow=`
float gust(vec2 p){
  float a=p.x*.0044-p.y*.0012,b=p.x*.0011+p.y*.0052,t=breeze.y;
  float front=.5+.5*sin(t*1.1-a+.9*sin(t*.23+b)+.6*sin(t*.41+1.3)),wave=.5+.5*sin(t*2.3-a*1.8+1.2*sin(b*1.6+t*.17)+.7);
  return .34+.78*front*front*(.65+.35*sin(t*.29+1.9))+.3*wave+.08*sin(t*5.1-a*3.4-b*2.7);
}
// Push of the air at a point, about .8 to the right in the mean, with slow eddies.
vec2 wind(vec2 p){
  float t=breeze.y;
  return breeze.x*gust(p)*vec2(1.+.25*sin(t*1.93+p.y*.021-p.x*.013),.22*sin(t*2.37+p.x*.017+p.y*.009));
}
// Flutter of a single leaf, -1..1, by a random number 0..1 of its own.
float flutter(float seed){
  float t=breeze.y;
  return .6*sin(t*(5.+floor(seed*4.))+seed*41.)+.4*sin(t*(8.+floor(seed*5.))+seed*17.);
}
// How far a painted place moves, in pixels: soft 0..1 is how far it gives way, turn 0..1 the moment
// of its rhythm (sway.webp). It leans with the gust and rocks back. Both change slowly from place to
// place, so that paint is carried along and never stretched; single leaves move in leaves.js.
vec2 sway(vec2 p,float soft,float turn){
  float t=breeze.y,g=gust(p),a=turn*6.283;
  vec2 lean=vec2(3.2,.7)*(g-.45),rock=g*vec2(1.5*sin(t*1.7+a),.8*sin(t*2.3+a*1.6+1.));
  return soft*breeze.x*(lean+rock);
}
`
