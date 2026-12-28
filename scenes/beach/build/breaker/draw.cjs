'use strict';
// Pictures of the packed sections: node draw.cjs <breaker.bin> <picture.png> [moments, comma separated] [span of x: -4,3.5]
const fs=require('node:fs'),path=require('node:path');
const root=process.env.WALLPAPERS||path.resolve(__dirname,'../../../..');
const {chromium,options}=require(root+'/build/browser.cjs');
const [,,from,to,when='-6,-4,-3,-2,-1.5,-1,-.6,-.3,-.05,.15,.4,.7,1,1.5,2,2.7,3.5,4.5,6,8,11,14',span='-4,3.5']=process.argv;
(async()=>{
  const raw=fs.readFileSync(from),u16=Array.from(new Uint16Array(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length)));
  const browser=await chromium.launch(options),page=await browser.newPage();
  const data=await page.evaluate(([u16,when,span])=>{
    const half=h=>{const s=h>>15?-1:1,e=h>>10&31,f=h&1023;return s*(e?2**(e-15)*(1+f/1024):2**-14*f/1024)};
    const d=u16.map(half),A=Math.asinh(-6/1.5),B=Math.asinh(14/1.5),C=Math.round(-A/(B-A)*63),s0=-A/C,s1=B/(62-C);
    const at=(k,tau)=>{const t=Math.asinh(tau/1.5),r=Math.min(62.999,Math.max(0,C+(t<0?t/s0:1+t/s1))),i=Math.floor(r),f=r-i,o=[];
      for(let u=0;u<128;u++){const a=((k*64+i)*128+u)*4,b=a+512;o.push([0,1,2,3].map(c=>d[a+c]*(1-f)+d[b+c]*f))}return o};
    const rows=when.length,W=620,z=W/(span[1]-span[0]),H=Math.round(z*1.75),c=document.createElement('canvas'),g=c.getContext('2d');
    c.width=W*3;c.height=H*rows;g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.font='13px sans-serif';
    when.forEach((tau,r)=>{for(let k=0;k<3;k++){
      const p=at(k,tau),X=x=>k*W+(x-span[0])*z,Y=y=>r*H+H-12-y*z;
      g.save();g.beginPath();g.rect(k*W,r*H,W-2,H-1);g.clip();
      g.fillStyle='#cfe6f2';g.beginPath();g.moveTo(X(span[0]),Y(-.3));p.forEach(q=>g.lineTo(X(q[0]),Y(q[1])));g.lineTo(X(span[1]),Y(-.3));g.fill();
      for(let i=1;i<128;i++){const a=p[i][2],w=Math.min(1,p[i][3]);g.strokeStyle='rgb('+[255*a,150*(1-w)*(1-a),200*(1-a)].map(v=>Math.max(0,v)|0)+')';g.lineWidth=2;g.beginPath();g.moveTo(X(p[i-1][0]),Y(p[i-1][1]));g.lineTo(X(p[i][0]),Y(p[i][1]));g.stroke()}
      [[51,'#080'],[76,'#d00'],[102,'#a0a']].forEach(([i,col])=>{g.fillStyle=col;g.beginPath();g.arc(X(p[i][0]),Y(p[i][1]),3.5,0,7);g.fill()});
      g.fillStyle='#000';g.fillText('kind '+k/2+'  tau '+tau,k*W+6,r*H+14);g.strokeStyle='#ccc';g.lineWidth=1;g.strokeRect(k*W,r*H,W-2,H-1);
      g.strokeStyle='#999';g.beginPath();g.moveTo(X(0),Y(0));g.lineTo(X(0),Y(1));g.stroke();g.restore();
    }});
    return c.toDataURL('image/png');
  },[u16,when.split(',').map(Number),span.split(',').map(Number)]);
  fs.writeFileSync(to,Buffer.from(data.split(',')[1],'base64'));
  await browser.close();
})().catch(e=>{console.error(e);process.exitCode=1});
