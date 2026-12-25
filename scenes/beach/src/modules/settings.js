export const defaults = Object.freeze({
  wind: 1, waves: 1, light: 1, quality: 'ultra', fps: 30, timeMode: 'auto', hour: 17, mode: '3d',
  load: 'free', resolution: 'full', edges: 'smooth', water: 'full'
})
export const ranges = Object.freeze({wind: [0,2], waves: [0,2], light: [.5,1.5], fps: [15,120], hour: [0,24]})
export const choices = Object.freeze({quality: ['eco','high','ultra'], timeMode: ['auto','manual','cycle'], mode: ['3d','2.5d'],
  load: ['free','medium','low','least'], resolution: ['full','medium','low'], edges: ['smooth','plain'], water: ['full','simple']})
// From here to "sharpness" only the 3D version is meant.
// Share of the time between two pictures that the video card may work. 'free' has no limit: there
// the resolution drops only when pictures are missing.
export const shares = Object.freeze({medium: .5, low: .3, least: .15})
// Simple parts of the picture, one by one. The least load has them all: the resolution alone cannot
// go that low.
export const simple = (settings, part) => settings[part] === 'simple' || settings.load === 'least'
// Share of the full resolution. Below 720 lines the picture would fall apart.
const parts = {full: 1, medium: .75, low: .5}
export const sharpness = ({resolution}, lines) => Math.min(1, Math.max(parts[resolution], 720/lines))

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
