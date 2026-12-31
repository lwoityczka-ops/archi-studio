// A 96-bit randomly generated lineage plus a role byte and 24-bit local ID.
// This is an injective mapping for supported IDs, not a hash of mutable geometry.
const digits='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$';
export const MAX_LOCAL_IFC_ID=0xffffff;
export const validLineage=value=>typeof value==='string'&&/^[0-9a-f]{24}$/.test(value);
export const validGlobalId=value=>typeof value==='string'&&/^[0-3][0-9A-Za-z_$]{21}$/.test(value);
export function createIFCLineage(){
  return Array.from(crypto.getRandomValues(new Uint8Array(12)),b=>b.toString(16).padStart(2,'0')).join('');
}
export function stableIFCGuid(lineage,role,id=0){
  if(!validLineage(lineage)||!Number.isInteger(role)||role<0||role>255||!Number.isInteger(id)||id<0||id>MAX_LOCAL_IFC_ID)throw Error('Invalid persistent IFC identity. Local element IDs must be integers between 1 and 16,777,215.');
  let n=(BigInt('0x'+lineage)<<32n)|(BigInt(role)<<24n)|BigInt(id),out='';
  for(let i=0;i<22;i++){out=digits[Number(n&63n)]+out;n>>=6n;}
  return out;
}
export function nextProjectId(project,requested){
  let max=0;
  for(const key of ['walls','doors','windows','rooms','elevations']){
    if(!Array.isArray(project[key]))continue;
    for(const e of project[key])if(Number.isSafeInteger(e?.id)&&e.id>0)max=Math.max(max,e.id);
  }
  return Math.max(max+1,Number.isSafeInteger(requested)&&requested>0?requested:1000);
}
