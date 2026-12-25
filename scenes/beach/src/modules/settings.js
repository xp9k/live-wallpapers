export const defaults = Object.freeze({
  wind: 1, waves: 1, light: 1, quality: 'ultra', fps: 30, timeMode: 'auto', hour: 17, mode: '3d'
})
export const ranges = Object.freeze({wind: [0,2], waves: [0,2], light: [.5,1.5], fps: [15,120], hour: [0,24]})
export const choices = Object.freeze({quality: ['eco','high','ultra'], timeMode: ['auto','manual','cycle'], mode: ['3d','2.5d']})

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
