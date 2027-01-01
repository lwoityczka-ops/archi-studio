import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import * as W from 'web-ifc';
import {buildIFC} from '../js/bim.js';
import {blankSpaces,saveSpace,spaceSVG,spaceCSV,spaceSchedule} from '../js/bim-space-authoring.js';
import {extractIFCSpaceInventory} from '../js/ifc-space-inventory.js';
import {createQARegistry,qaBinding,buildProjectQA} from '../js/project-qa.js';
const out=process.argv[2];if(!out)throw Error('Supply an output directory.');mkdirSync(out,{recursive:true});
const p={projectName:'Fictional design studio — concept evidence',ifcLineage:'abcdef0123456789abcdef01',wallHeight:3,wallThickness:.2,matWalls:'white',matFloor:'oak',walls:[[-2,1,8,1],[8,1,8,9],[8,9,-2,9],[-2,9,-2,1],[3,1,3,9],[3,5,8,5]].map(([x1,y1,x2,y2],i)=>({id:i+1,x1,y1,x2,y2})),doors:[],windows:[],rooms:[],elevations:[],bimSpaces:blankSpaces()};
for(const [code,name,x,y,width,length,netArea] of [['S-01','Project workshop',-1.9,1.1,4.8,7.8,true],['S-02','Consultation',3.1,1.1,4.8,3.8,true],['S-03','Material library',3.1,5.1,4.8,3.8,false]]){
 p.bimSpaces=saveSpace(p,p.bimSpaces,{code,name,x,y,width,length,height:3,reviewed:true,netArea});
}
const name='ArchiStudio-023-Studio.ifc',ifc=buildIFC(p,{includeSpaces:true,date:new Date('2027-01-01T00:00:00Z')}),bytes=new TextEncoder().encode(ifc);
const write=(n,v)=>writeFileSync(join(out,n),v),json=(n,v)=>write(n,JSON.stringify(v,null,2)+'\n');
write(name,ifc);write('ArchiStudio-023-Studio-Plan.svg',spaceSVG(p,p.bimSpaces));write('ArchiStudio-023-Studio-Schedule.csv',spaceCSV(p,p.bimSpaces));json('ArchiStudio-023-Studio.astudio.json',p);
const api=new W.IfcAPI();await api.Init(undefined,true);try{json('IFC-space-inventory.json',extractIFCSpaceInventory(api,W,bytes));}finally{api.Dispose();}
const reg=createQARegistry(),blob=new Blob([bytes]);await reg.begin('ifcSpaces',()=>qaBinding(p,'ifcSpaces'))(blob,name);await reg.verifyFile(blob);
json('QA-Report.json',await buildProjectQA(p,null,reg));json('Authored-quantities.json',spaceSchedule(p,p.bimSpaces));
write('README.txt','Original fictional single-storey design-studio geometry, not a buildable design. Open the .astudio.json in ArchiStudio; IFC in an IFC viewer; SVG in a vector editor; CSV in a spreadsheet. Geometric footprint/perimeter/volume are simple rectangle/prism calculations, not certified quantities. Two spaces have an author-confirmed concept net area; the material library deliberately has no published net floor area. No automatic enclosure, room boundary relationship, deduction, clinical, code, native Revit/Archicad or professional approval. Plan NTS, model coordinates in metres; full conservative wall envelopes, openings not drawn in this plan.\n');
console.log(JSON.stringify({spaces:p.bimSpaces.spaces.length,footprintArea:73.92,confirmedNetAreaSubtotal:55.68,sourceSHA256:createHash('sha256').update(bytes).digest('hex')}));
