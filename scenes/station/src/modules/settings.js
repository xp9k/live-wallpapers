// Values come from the wallpaper host (Lively, Plasma) or from the address in a browser.
// build/build.cjs makes the menus of the hosts from the defaults, ranges and choices.
export const defaults = Object.freeze({
  wind: 1, light: 1, clouds: 'some', animals: 'some', fireflies: 60, quality: 'ultra', fps: 30, timeMode: 'auto', hour: 14
})
export const ranges = Object.freeze({wind: [0,2], light: [.5,1.5], fireflies: [0,160], fps: [8,60], hour: [0,24]})
export const choices = Object.freeze({clouds: ['none','few','some','many','most'], animals: ['none','few','some','many'],
  quality: ['eco','high','ultra'], timeMode: ['auto','manual','day5','day10','day30']})

export function assign(settings, values) {
  for (const [key, [min, max]] of Object.entries(ranges)) {
    const value = values[key]
    if (value != null && value !== '' && Number.isFinite(+value)) settings[key] = Math.min(max, Math.max(min, +value))
  }
  settings.fireflies = Math.round(settings.fireflies)
  for (const [key, items] of Object.entries(choices)) if (items.includes(values[key])) settings[key] = values[key]
  // The short day of older settings.
  if (values.timeMode === 'cycle') settings.timeMode = 'day5'
}

// Seconds of the scene for one hour of its day. By hand the hour stands still.
const lengths = {manual: Infinity, day5: 12.5, day10: 25, day30: 75}
export const hourLength = ({timeMode}) => lengths[timeMode] ?? 3600
// The hour at other moments of the scene, counted from one that is known: set(hour, time).
export function hours(settings) {
  let hour = 0, then = 0
  const at = time => ((hour + (time - then) / hourLength(settings)) % 24 + 24) % 24
  at.set = (known, time) => { hour = known; then = time }
  return at
}

export function hourOfDay(settings, time) {
  if (settings.timeMode !== 'auto') return (settings.hour + time / hourLength(settings)) % 24
  const now = new Date()
  return now.getHours() + now.getMinutes()/60 + (now.getSeconds() + now.getMilliseconds()/1000)/3600
}
