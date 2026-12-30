// Pure render calculations for deterministic tests. Pixel budget is independent of DPR.
export function screenshotRatio(width, height, requested, maxTextureSize = 4096) {
  if (![width,height,requested,maxTextureSize].every(n => Number.isFinite(n) && n > 0)) throw new Error('Render dimensions are unavailable.');
  return Math.min(requested, 4, maxTextureSize/width, maxTextureSize/height, Math.sqrt(16_000_000/(width*height)));
}
export function openingDetail(opening, length, wallHeight, thickness) {
  const {width,height,t,kind} = opening;
  const bottom = kind === 'window' ? opening.sill : 0;
  const center = t*length;
  if (![width,height,t,bottom,length,wallHeight,thickness].every(Number.isFinite) || width <= 0.12 || height <= 0.12 || bottom < 0 || center-width/2 < -1e-8 || center+width/2 > length+1e-8 || bottom+height > wallHeight+1e-8 || thickness <= 0) return null;
  return {center,bottom,width,height,bar:Math.min(0.045,width/8,height/8),depth:Math.min(thickness,0.09),glass:kind==='window'};
}
