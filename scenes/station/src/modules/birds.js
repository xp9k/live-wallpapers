import {troupe} from './birds/puppets.js'
import {sparrows} from './birds/sparrows.js'
import {sky} from './birds/sky.js'
import {meadow} from './birds/meadow.js'
import {owl} from './birds/owl.js'

// Life in the air and on the edges: far birds behind the hills and crowns, near ones in front of all.
export async function birds(world){
  const far=troupe(world.stage,260),near=troupe(world.stage,120)
  const heaven=sky(world,far),low=sky(world,near),flock=sparrows(world,near),moths=meadow(world,near),night=owl(world,near)
  return [
    {order:10,step:heaven.step,seek:heaven.seek,draw(values){
      far.clear()
      heaven.far(values)
      far.draw(values)
    }},
    {order:60,
      step(time,dt){low.step(time,dt);flock.step(time);moths.step(time,dt);night.step(time)},
      seek(time){low.seek(time);flock.seek(time);moths.seek(time);night.seek(time)},
      draw(values){
        near.clear()
        night.draw(values)
        low.near(values)
        flock.draw(values)
        moths.draw(values)
        near.draw(values)
      }}
  ]
}
