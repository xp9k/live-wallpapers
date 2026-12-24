// Reads a picture back as bytes, red, green, blue and alpha, scaled to the wanted size.
export function pixels(image,width=image.width,height=image.height){
  const canvas=document.createElement('canvas'),pen=canvas.getContext('2d',{willReadFrequently:true})
  canvas.width=width;canvas.height=height
  pen.drawImage(image,0,0,width,height)
  return pen.getImageData(0,0,width,height).data
}
