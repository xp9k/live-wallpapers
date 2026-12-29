// Cloud time never wraps at midnight. Integrate changes of wind and clock
// rate so moving either control does not teleport an existing cloud.
export const cloudWind=[20,13] // metres per second before time compression

export function cloudMotion(settings,weather){
  return {
    way:0,age:0,deck:0,
    get drift(){return settings.timeMode==='cycle'?6:1},
    get speed(){return this.drift*settings.wind},
    get growth(){
      // Weak winds still feed thermals. Limit turnover at high wind so
      // billows remain coherent even in the two-minute day.
      const {wind,timeMode}=settings
      if(timeMode==='cycle')return Math.min(11*wind,1.8+1.2*wind)*1.8
      return Math.min(2*wind,.8+.2*wind)
    },
    step(dt){
      this.way+=this.speed*dt
      this.age+=this.growth*dt
      this.deck+=this.drift*weather.wind*dt
    },
    seek(t){
      this.way=this.age=this.deck=0
      this.step(t)
    }
  }
}
