// Plankton, now and then a bubble (1) and sand (2).
export function specks(rand){
  const points=[]
  for(let i=0;i<1760;i++)points.push(rand(),rand(),rand(),i%57===0?1:i%6===0?2:0)
  return new Float32Array(points)
}
