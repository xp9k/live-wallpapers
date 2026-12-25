// Scene detail for the quality levels: most pixels of the picture and samples for its edges.
// Every part keeps finer choices of its own under the same names.
export const detail=[
  {name:'low',pixels:.93e6,samples:0},
  {name:'medium',pixels:1.7e6,samples:2},
  {name:'high',pixels:3.7e6,samples:4},
  {name:'ultra',pixels:8.4e6,samples:4}
]
// Simple parts of the picture, one by one. The least load has them all. part: water, haze, shadows, corals.
export const simple=(settings,part)=>settings[part]==='simple'||settings.load==='least'
