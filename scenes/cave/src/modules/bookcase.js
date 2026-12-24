import {timber,workshop,furniture,ease} from '../assets/models/joinery.js'
import {binding,shelf} from '../assets/models/book.js'

// Frame: x along the front to the far side, y up, z out of the front; origin at the near corner.
const at=[-2.25,-7.36],yaw=1.201,W=1.068,D=.33,H=2.15
const F=.026                                   // depth of the face frame
const levels=[1.706,1.350,.965,.600,.245]     // tops of the shelves

export async function bookcase(world){
  const [material,bound]=await Promise.all([timber(world),binding(world)])
  return furniture(at,yaw,material,fine=>{
    const {board,mesh}=workshop(3301,fine)
    // Sides of three planks each.
    for(const x of [0,W-.022])for(let i=0;i<3;i++){
      const w=(D-F)/3
      board({x:[x,x+.022],y:[0,H-.045],z:[-D+i*w+.0007,-D+(i+1)*w-.0007],along:'y',r:.0025,worn:.9,step:.05,tone:.92,dirt:[.6,.4],seam:.75})
    }
    // Back of six planks.
    const q=(W-.044)/6
    for(let i=0;i<6;i++)board({x:[.022+i*q+.0008,.022+(i+1)*q-.0008],y:[.05,H-.05],z:[-D+.004,-D+.017],along:'y',r:.002,worn:.5,step:.1,tone:.78,dirt:[.5,.5],seam:.8})
    // Face frame: stiles and the shaped upper rail.
    const s=.074
    board({x:[-.002,s],y:[0,H-.043],z:[-F,0],along:'y',r:.0045,worn:1.4,step:.024,dirt:[.6,.4],tone:1.04})
    board({x:[W-s,W+.002],y:[0,H-.043],z:[-F,0],along:'y',r:.0045,worn:1.4,step:.024,dirt:[.6,.4],tone:1.04})
    const m=W/2,half=m-s
    board({x:[s-.002,W-s+.002],y:[2.030,H-.043],z:[-F+.001,-.002],r:.0035,step:.011,dirt:[.4,.4],
      warp:(x,y,z)=>{
        // Ears at both ends, a step, then a flat arch.
        const t=Math.abs(x-m)/half,up=.030*(1-ease(.70,.82,t))+.006*(1-t*t)
        return [x,y+up*(H-.043-y)/(H-.043-2.030),z]
      }})
    board({x:[s-.002,W-s+.002],y:[.02,.115],z:[-F+.001,-.004],r:.004,dirt:[.5,.5]})
    // Cornice of three mouldings that run round the front and the sides.
    for(const [y0,y1,o,r] of [[H-.050,H-.036,.008,.004],[H-.037,H-.018,.018,.007],[H-.018,H,.028,.0045]]){
      board({x:[-o,W+o],y:[y0,y1],z:[-.030,o],r,worn:1.2,step:.024,tone:1.05})
      for(const x of [[-o,.03],[W-.03,W+o]])board({x,y:[y0,y1],z:[-D-.004,-.0305],along:'z',r,worn:1.1,step:.03})
    }
    board({x:[.01,W-.01],y:[H-.03,H-.004],z:[-D,-.03],r:.002,worn:.4,tone:.85})
    for(const y of levels)
      board({x:[.020,W-.020],y:[y-.022,y],z:[-D+.016,-.006],r:.0035,worn:1.4,step:.024,dirt:[.7,.7],tone:1.0,warp:(a,b,c)=>[a,b-.0035*Math.sin(Math.PI*a/W),c]})
    return [mesh(material),books(fine).mesh(bound)]
  })
}

// The books of the reference picture, shelf by shelf. Leaning ones rest on their neighbours.
function books(fine){
  const all=shelf(fine),over=.030
  // The viewer looks past the near stile, so everything stands a little to the far side.
  const stand=(o,x,...rest)=>all.stand(o,x+over,...rest),lie=(o,x,...rest)=>all.lie(o,x+over,...rest)
  const y=levels.map(v=>v-.0015)
  const b=(cell,thick,high,deep)=>({cell,thick,high,deep})
  stand(b(0,.036,.268,.19),.127,y[0],-.030,-.165)
  stand(b(1,.030,.250,.18),.200,y[0],-.036,-.170)
  lie(b(3,.043,.238,.175),.318,y[0],-.030,.02)
  lie(b(2,.040,.205,.160),.300,y[0]+.0435,-.034,-.05)
  stand(b(4,.042,.262,.200),.657,y[0],-.034,.20)
  stand(b(5,.040,.258,.185),.707,y[0],-.030,.20)
  stand(b(6,.046,.262,.190),.757,y[0],-.036,.19)
  stand(b(7,.042,.262,.190),.813,y[0],-.030,.19)

  stand(b(8,.036,.268,.19),.080,y[1],-.030,0)
  stand(b(9,.040,.240,.18),.166,y[1],-.034,-.17)
  stand(b(10,.034,.262,.18),.236,y[1],-.030,-.20)
  lie(b(12,.044,.232,.175),.350,y[1],-.030,.03,true)
  lie(b(11,.028,.170,.120),.270,y[1]+.0445,-.075,.05)
  stand(b(13,.050,.262,.225),.700,y[1],-.030,.125)
  stand(b(14,.048,.258,.190),.764,y[1],-.034,.125)
  stand(b(15,.054,.268,.190),.827,y[1],-.028,.125)

  stand(b(16,.030,.198,.150),.078,y[2],-.034,-.02)
  stand(b(17,.040,.242,.180),.128,y[2],-.030,-.085)
  stand(b(18,.044,.256,.180),.186,y[2],-.028,-.105)
  stand(b(19,.036,.212,.160),.262,y[2],-.034,-.15)
  stand(b(20,.036,.222,.170),.332,y[2],-.030,-.235)
  lie(b(21,.052,.262,.190),.520,y[2],-.028,.02)
  lie(b(22,.050,.236,.180),.528,y[2]+.0525,-.030,-.02)
  lie(b(23,.026,.206,.150),.524,y[2]+.103,-.040,.06)

  stand(b(24,.036,.208,.160),.112,y[3],-.032,-.125)
  stand(b(25,.034,.236,.180),.172,y[3],-.030,-.19)
  lie(b(27,.046,.232,.170),.320,y[3],-.032,-.02)
  lie(b(26,.052,.246,.185),.316,y[3]+.0465,-.028,.03)
  stand(b(28,.034,.216,.200),.691,y[3],-.032,.06)
  stand(b(29,.034,.212,.170),.730,y[3],-.030,.07)
  stand(b(27,.040,.216,.170),.770,y[3],-.034,.10)
  stand(b(7,.030,.226,.165),.818,y[3],-.040,.10)
  stand(b(30,.044,.250,.180),.854,y[3],-.028,.10)
  // The lowest shelf is mostly hidden by the bed.
  stand(b(12,.040,.225,.170),.090,y[4],-.034,0)
  stand(b(20,.036,.215,.170),.133,y[4],-.030,-.03)
  lie(b(5,.045,.240,.180),.480,y[4],-.034,.05)
  return all
}
