// The surface of a solid in a grid that follows the view: cells are small near the eye and grow with the distance.
// Both build/models/ground.cjs and terrain.js walk it in the same order, so that only the places inside of the
// cells have to be kept, and no triangles.
export const net={columns:376,rows:348,levels:208,first:1.15,near:2.5,far:1.45,slant:1.06,edge:.35,low:-.3}
export const way=t=>net.first*Math.exp(net.near*t+net.far*t**5),wide=s=>net.slant*s+net.edge,tall=s=>.0054*s+.0009
// i: across, j: away from the eye, w: up, all in cells.
export function place(i,j,w,out,at){
  const s=way(j/net.rows)
  out[at]=(i/net.columns*2-1)*wide(s);out[at+1]=w*tall(s)+net.low;out[at+2]=-s
}
const grown=(a,size)=>{if(a.length>=size)return a;const b=new Uint32Array(a.length*2);b.set(a);return b}
// starts, runs: for every upright line of the grid the levels at which it leaves or enters the rock, it begins inside.
// n: cells joined to one along each side. cells: number of the cell of each point, quads: four points each, outside up.
export function weave(starts,runs,n=1){
  const C=net.columns/n,R=net.rows/n,L=net.levels/n,H=L+1
  let cells=new Uint32Array(1<<17),quads=new Uint32Array(1<<19),count=0,q=0
  let here=new Uint8Array((C+1)*H),next=new Uint8Array((C+1)*H),old=new Int32Array(C*L),ids=new Int32Array(C*L)
  let low0=new Int32Array(C+1),low1=new Int32Array(C+1),high0=new Int32Array(C+1),high1=new Int32Array(C+1)
  const line=(j,out,low,high)=>{
    for(let i=0;i<=C;i++){
      const k=j*n*(net.columns+1)+i*n,a=starts[k],b=starts[k+1],o=i*H
      let state=1,w=0
      for(let r=a;r<b;r++){const t=Math.ceil(runs[r]/n);for(;w<t;w++)out[o+w]=state;state^=1}
      for(;w<H;w++)out[o+w]=state
      low[i]=Math.ceil(runs[a]/n)-1;high[i]=Math.ceil(runs[b-1]/n)-1
    }
  }
  const quad=(a,b,c,d,turn)=>{quads=grown(quads,q+4);quads[q]=a;quads[q+1]=turn?d:b;quads[q+2]=c;quads[q+3]=turn?b:d;q+=4}
  line(0,here,low0,high0)
  for(let j=0;j<R;j++){
    line(j+1,next,low1,high1)
    for(let i=0;i<C;i++){
      const from=Math.max(0,Math.min(low0[i],low0[i+1],low1[i],low1[i+1])),to=Math.min(L-1,Math.max(high0[i],high0[i+1],high1[i],high1[i+1]))
      for(let w=from;w<=to;w++){
        const a=i*H+w,b=a+H,s=here[a],sum=s+here[a+1]+here[b]+here[b+1]+next[a]+next[a+1]+next[b]+next[b+1]
        if(sum===0||sum===8)continue
        const c=i*L+w
        cells=grown(cells,count+1)
        cells[count]=(j*C+i)*L+w;ids[c]=count++
        if(i&&j&&s!==here[a+1])quad(old[c-L],old[c],ids[c],ids[c-L],!s)
        if(j&&w&&s!==here[b])quad(old[c-1],ids[c-1],ids[c],old[c],!s)
        if(i&&w&&s!==next[a])quad(ids[c-L-1],ids[c-1],ids[c],ids[c-L],s)
      }
    }
    ;[here,next,low0,low1,high0,high1,old,ids]=[next,here,low1,low0,high1,high0,ids,old]
  }
  return {cells:cells.subarray(0,count),quads:quads.subarray(0,q)}
}
// Two triangles for every four points, cut along the shorter way.
export function triangles(quads,position){
  const index=new Uint32Array(quads.length*1.5),far=(a,b)=>(position[a*3]-position[b*3])**2+(position[a*3+1]-position[b*3+1])**2+(position[a*3+2]-position[b*3+2])**2
  for(let q=0,k=0;q<quads.length;q+=4,k+=6){
    const a=quads[q],b=quads[q+1],c=quads[q+2],d=quads[q+3]
    if(far(a,c)<far(b,d)){index[k]=a;index[k+1]=b;index[k+2]=c;index[k+3]=a;index[k+4]=c;index[k+5]=d}
    else{index[k]=a;index[k+1]=b;index[k+2]=d;index[k+3]=b;index[k+4]=c;index[k+5]=d}
  }
  return index
}
