// Values come from the wallpaper host (Lively, Plasma) or from the address in a browser.
// build/build.cjs makes the menus of the hosts from the defaults and ranges.
export const defaults = Object.freeze({
  light: 1, snow: 1, tv: 1, twinkle: 1, quality: 'high', fps: 30, timeMode: 'auto', hour: 19
})
export const ranges = Object.freeze({light: [.5,1.5], snow: [0,2], tv: [0,2], twinkle: [0,1], fps: [15,60], hour: [0,24]})
export const choices = Object.freeze({quality: ['eco','high','ultra'], timeMode: ['auto','manual','cycle']})

export function assign(settings, values) {
  for (const [key, [min, max]] of Object.entries(ranges)) {
    const value = values[key]
    if (value != null && value !== '' && Number.isFinite(+value)) settings[key] = Math.min(max, Math.max(min, +value))
  }
  for (const [key, items] of Object.entries(choices)) if (items.includes(values[key])) settings[key] = values[key]
}

export function hourOfDay(settings, time) {
  if (settings.timeMode === 'manual') return settings.hour
  if (settings.timeMode === 'cycle') return (settings.hour + time / 5) % 24
  const now = new Date()
  return now.getHours() + now.getMinutes()/60 + (now.getSeconds() + now.getMilliseconds()/1000)/3600
}
