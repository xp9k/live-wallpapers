import {BufferGeometry,Mesh,Scene} from '../../../../build/libs/three/three.module.min.js'

// The programs that this hour and weather do not need yet: clouds behind a deck, the deck itself, rain. The
// driver compiles them beside the pictures, one after another, so that nothing stops when they are needed.
// list: gives pairs of a material and the target that it draws to.
export function warming(renderer,camera,list){
  const room=new Scene(),sheet=new Mesh(new BufferGeometry())
  room.add(sheet)
  let left=[],wait=0
  return {
    begin(){left=list();wait=60},
    // Once in every step of the scene: a second after the start the first one, then six in a second.
    step(){
      if(!left.length||wait-->0)return
      const [material,target]=left.shift(),before=renderer.getRenderTarget()
      wait=9
      sheet.material=material
      renderer.setRenderTarget(target)
      renderer.compile(room,camera)
      renderer.setRenderTarget(before)
    }}
}
