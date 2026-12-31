// Original room briefing questions. No copied regulatory or clinical standards, no default values.
const prompts=(prefix,rows)=>rows.map(([id,discipline,title,question,ownerHint])=>Object.freeze({id:prefix+':'+id,discipline,title,question,ownerHint}));
const common=prompts('common',[
 ['function','Operations','Room function and activities','What activities, user groups, operating times and room-sharing arrangements must be agreed?','Client / operator'],
 ['capacity','Operations','Occupancy and workflow','How many users and staff are expected and what peak use, task sequences and supervision needs require review?','Client / operator'],
 ['access','Accessibility','Inclusive approach and use','What mobility, sensory, cognitive and assistance needs should the room and its approaches accommodate?','Architect / access specialist'],
 ['circulation','Accessibility','Movement and transfer','Which entrances, equipment movement, transfers, turning needs and clear routes require specialist review?','Architect / access specialist'],
 ['safety','Life safety','Fire and emergency strategy','Which room-specific escape, hazard, alarm, emergency assistance and authority review requirements apply?','Fire specialist / architect'],
 ['privacy','Operations','Privacy and dignity','What visual, auditory, data and personal privacy needs must be reviewed with users?','Client / architect'],
 ['furniture','Equipment','Furniture','What loose and fixed furniture, positions and use clearances should be reviewed?','Client / interiors / QS'],
 ['equipment','Equipment','Equipment and replacement','Which equipment, weights, connection interfaces, delivered sizes and maintenance clearances require a coordinated schedule?','Operator / equipment specialist'],
 ['storage','Equipment','Storage and stock','What storage is required, by stock type, access, capacity and environmental conditions?','Operator / architect'],
 ['power','Electrical','Power and outlets','Which equipment and user tasks need power, circuit and outlet review by the electrical specialist?','Electrical engineer'],
 ['lighting','Electrical','Lighting and controls','What task, ambient, emergency, control and glare requirements need lighting design and review?','Lighting / electrical specialist'],
 ['resilience','Electrical','Backup and continuity','Which room functions require backup or continuity planning, and who confirms the duty and outage scenario?','Operator / electrical engineer'],
 ['data','ICT and security','Data and communication','Which communications, connectivity, device locations, interoperability and privacy needs require review?','ICT specialist / operator'],
 ['security','ICT and security','Access and security','What visitor, staff and equipment access controls, alarms or security interfaces are appropriate?','Security specialist / operator'],
 ['water','Water and drainage','Water and sanitary needs','Which water, sanitary, drainage or specialist fluid interfaces are actually required?','Wet services engineer'],
 ['clean','Maintenance','Cleaning and waste','What cleaning processes, storage, material compatibility and waste collection should be planned?','Facilities manager / operator'],
 ['maintenance','Maintenance','Service and replacement access','How will components be inspected, maintained, isolated and replaced without disrupting users?','Facilities manager / engineers'],
 ['commission','Commissioning','Acceptance and handover','What demonstrations, inspections, commissioning evidence, training and handover documents should be requested?','Client / discipline leads'],
 ['drawings','Coordination','Drawings and schedules','Which plan, detail, equipment, finish, door, services and specification references require coordinated issue?','Architect / discipline leads'],
 ['structure','Coordination','Structural interfaces','What loads, fixings, vibration, support or penetrations need structural and discipline coordination?','Structural engineer / architect'],
 ['future','Operations','Flexibility and change','Which likely change-of-use, equipment upgrades or operational alterations should be considered?','Client / architect'],
 ['specialist','Coordination','Unresolved specialist decisions','Which specialist decisions, responsible roles, evidence and dependencies remain open before technical issue?','Project lead']
]);
const indoor=prompts('indoor',[
 ['floor','Architecture and finishes','Floor system and finish','Which floor finishes, transitions, cleaning, slip considerations and substrate details need review?','Architect / interiors'],
 ['wall','Architecture and finishes','Walls, linings and protection','Which wall finishes, durability, protection, impact, hygiene and fixing requirements apply?','Architect / interiors'],
 ['ceiling','Architecture and finishes','Ceiling and overhead coordination','What ceiling treatment, access panels, suspended equipment and coordinated services need review?','Architect / MEP'],
 ['door','Architecture and finishes','Doors and hardware','Which door type, operation, access, hardware and equipment movement interfaces require coordinated design?','Architect / hardware specialist'],
 ['glazing','Architecture and finishes','Windows, glazing and shading','Which views, privacy, glare, shading, safety and opening needs should be reviewed?','Architect / facade specialist'],
 ['acoustics','Mechanical and environment','Sound and vibration','Which noise sources, privacy and acoustic or vibration targets require specialist assessment?','Acoustic specialist'],
 ['ventilation','Mechanical and environment','Ventilation and air quality','What occupancy, processes, pollutants, environmental controls and ventilation requirements should the mechanical specialist determine?','Mechanical engineer'],
 ['temperature','Mechanical and environment','Thermal conditions','Which comfort, equipment and operational conditions require thermal design and specialist review?','Mechanical engineer'],
 ['services','Coordination','Service routes and penetrations','How will duct, pipe and cable routes, access, penetrations and interfaces be coordinated with structure and finishes?','Architect / MEP'],
 ['moisture','Architecture and finishes','Moisture and wet interfaces','Which water exposure, waterproofing, drainage, cleaning or condensation risks need technical design?','Architect / wet services']
]);
const external=prompts('external',[
 ['surface','Architecture and finishes','External surface and edges','Which surfacing, transitions, exposure, wear and edge conditions require review?','Landscape architect / civil engineer'],
 ['drainage','Water and drainage','Surface water and drainage','Which runoff, soil, drainage, water collection and maintenance interfaces need specialist review?','Civil / landscape engineer'],
 ['shade','Mechanical and environment','Weather and shelter','What shade, shelter, wind, heat, daylight and seasonal exposure should be reviewed?','Landscape architect / environmental specialist'],
 ['routes','Accessibility','External routes and wayfinding','Which approach, route surface, rest, signage and inclusive movement needs should be reviewed?','Landscape / access specialist'],
 ['planting','Maintenance','Landscape and ecology','What planting, habitat, irrigation, maintenance, visibility and seasonal constraints need assessment?','Landscape architect / ecologist']
]);
const sectorRows={
 healthcare:[
 ['clinical','Specialist','Clinical service brief','Which approved service model, patient groups, acuity, clinical tasks and clinical planner decisions apply to this room?','Clinical planner / operator'],
 ['infection','Specialist','Infection prevention review','Which clinical infection-control, hand hygiene, cleanability and environmental interfaces require qualified review?','IPC lead / clinical planner'],
 ['flows','Operations','Patient, staff and material flows','Which patient, visitor, staff, clean supply and waste interfaces require review of controlled movement and sequencing?','Clinical planner / IPC'],
 ['medtech','Equipment','Medical technology and furniture','Which specific devices, furniture, connections, mounting, access and biomedical documentation must be agreed?','Biomedical engineer / clinical planner'],
 ['essential','Electrical','Clinical power and continuity','Which medical functions need specialist electrical continuity and equipment connection assessment?','Electrical / biomedical engineer'],
 ['clinical-air','Mechanical and environment','Clinical environmental review','What specialist environment, infection prevention and equipment dependencies require mechanical review?','Mechanical engineer / IPC'],
 ['medgas','Specialist','Specialist service interfaces','Are medical gases or other specialist utility interfaces needed, and who will define and verify them?','Clinical planner / specialist engineer'],
 ['decontam','Maintenance','Cleaning and decontamination workflow','Which clinical cleaning, handling, waste and maintenance arrangements must be reviewed?','IPC / facilities manager'],
 ['dignity','Accessibility','Patient dignity and support','What dignity, assistance, family, sensory and communication needs require explicit review?','Patient representatives / clinical planner']
 ],
 education:[['pedagogy','Operations','Learning mode','Which group sizes, teaching arrangements, learning activities and adaptability need review?','Educator / architect'],['safeguard','Specialist','Safeguarding and oversight','Which child-safeguarding, supervision and managed-access arrangements should the education operator review?','School / safeguarding lead'],['learning','Equipment','Learning tools','Which teaching displays, experiments, storage and technology require coordinated provision?','Educator / ICT'],['sensory','Accessibility','Sensory learning support','Which sensory, acoustic and differentiated learning requirements need review?','Educator / access specialist']],
 housing:[['household','Operations','Household needs','Which household structures, daily tasks, privacy and adaptability should be considered?','Resident / architect'],['domestic','Equipment','Domestic appliances','Which appliances, utilities, storage and maintenance interfaces are required?','Client / wet services'],['living','Architecture and finishes','Domestic comfort and durability','Which lifestyle, cleaning, comfort and durable finish preferences are appropriate?','Resident / architect']],
 workplace:[['workstyle','Operations','Working patterns','Which focused, collaborative, confidential and hybrid activities must this space support?','Tenant / workplace planner'],['tech','ICT and security','Workplace technology','Which meeting, workpoint, audiovisual and connectivity needs require review?','Tenant / ICT'],['wellbeing','Mechanical and environment','Workplace comfort','Which glare, privacy, noise, thermal and ergonomic needs should be assessed?','Operator / interiors']],
 culture:[['collection','Specialist','Collection and exhibit needs','What object handling, security, environmental, mounting and access requirements need curatorial review?','Curator / conservation specialist'],['audience','Operations','Audience and event operation','Which audiences, interpretive activities and changing event layouts need coordination?','Curator / operator'],['display','Equipment','Exhibition interfaces','Which display, AV, lighting and installation interfaces need a specialist brief?','Exhibition designer']],
 hospitality:[['guest','Operations','Guest experience','Which service, privacy, rest, amenity and guest preferences belong in this room?','Operator / interiors'],['service','Maintenance','Turnover and housekeeping','Which housekeeping, replenishment and maintenance processes require coordinated access?','Operator / housekeeping'],['food','Specialist','Food and beverage interfaces','If relevant, what food-service, cleaning, storage and specialist utility needs require review?','Operator / food-service specialist']],
 transport:[['passenger','Operations','Passenger operation','What passenger flow, waiting, information and disruption scenarios should be reviewed?','Transport operator'],['wayfinding','Accessibility','Passenger information','Which information, assistance and inclusive wayfinding interfaces are needed?','Operator / access specialist'],['ops','Specialist','Transport systems interface','Which vehicle, ticketing, security or operational systems need specialist review?','Transport systems specialist']],
 production:[['process','Specialist','Process requirements','Which activities, process hazards, equipment, maintenance and material flows should process specialists define?','Process engineer / operator'],['logistics','Operations','Handling and logistics','What goods, personnel, delivery and handling interfaces need coordination?','Logistics / operator'],['utilities','Mechanical and environment','Process utility interfaces','Which process-specific emissions, utilities or environmental conditions need engineering review?','Process / MEP engineer']],
 sport:[['activity','Operations','Activity and user groups','Which athlete, spectator, activity type and operating scenarios require planning?','Sports operator'],['sports-equipment','Equipment','Sport equipment and surfaces','Which playing equipment, storage, support and activity surfaces need specialist selection?','Sport specialist / operator'],['wet','Specialist','Wet and recovery facilities','If applicable, which wet-use, cleaning and equipment requirements need specialist review?','Operator / wet services']],
 retail:[['stock','Operations','Display and stock','Which merchandise, stocking, display change and customer experiences need review?','Retail operator'],['transaction','ICT and security','Retail service systems','Which ordering, point-of-sale, security and communications requirements apply?','Retail / ICT'],['receiving','Maintenance','Replenishment and waste','How will deliveries, replenishment, cleaning and waste occur without unintended disruption?','Retail operator']],
 heritage:[['fabric','Specialist','Significant fabric','Which retained fabric, conservation constraints and reversible intervention requirements require specialist approval?','Heritage specialist'],['records','Coordination','Existing-condition evidence','Which survey drawings, condition records and conservation details should be linked?','Architect / heritage specialist'],['reuse','Operations','Adapted use','Which new functions and maintenance needs must be reconciled with significant existing fabric?','Client / conservation specialist']],
 community:[['groups','Operations','Community use','Which groups, simultaneous activities, shared use and cultural preferences should be consulted?','Community representatives'],['assembly','Specialist','Assembly and event arrangements','Which assembly, ceremony, setup and transition requirements need professional review?','Operator / architect'],['storage','Equipment','Shared equipment','Which group-specific equipment, furniture and secure shared storage should be planned?','Community operator']],
 research:[['protocol','Specialist','Research activity brief','Which experiments, sample handling, controlled processes and specialist approvals apply?','Principal investigator / lab planner'],['containment','Specialist','Laboratory risk review','What laboratory-specific containment, hazard, access and waste dependencies require qualified review?','Safety / laboratory specialist'],['instrument','Equipment','Instrument interfaces','Which instrument loads, environmental tolerances, connections and replacement access must be confirmed by suppliers and specialists?','Lab planner / equipment specialist']],
 landscape:[['ecology','Specialist','Ecological requirements','Which habitats, species, site conditions and environmental review constraints apply?','Ecologist / landscape architect'],['public','Operations','Public use and stewardship','Which users, activity patterns, events and stewardship needs must be considered?','Client / landscape architect'],['weather','Specialist','Climate and water stewardship','What climate, water and ecological resilience requirements need specialist assessment?','Landscape / civil engineer']]
};
const sectors=Object.fromEntries(Object.entries(sectorRows).map(([s,rows])=>[s,prompts('sector',rows).map(x=>Object.freeze({...x,id:'sector:'+s+':'+x.id.slice(7)}))]));
const hospitalText={
 arrival:['Reception and registration','Which registration, confidentiality, arrival assistance and information workflows must be reviewed?'],
 waiting:['Waiting and patient support','Which waiting groups, carers, distress, dignity, communication and accessibility needs should be considered?'],
 triage:['Triage assessment','Which triage workflows, equipment, privacy, controlled access and clinical support interfaces must the clinical planner confirm?'],
 consult:['Consultation and examination','Which examination activities, patient transfer, consultation privacy, clinical equipment and assistance needs must be confirmed?'],
 treatment:['Treatment procedures','Which intended treatments, equipment layouts, specialist services and patient/staff workflows need clinical review?'],
 bed:['Inpatient bedroom','Which inpatient care, bed movement, family support, belongings, clinical equipment and dignity requirements need review?'],
 critical:['Critical care','Which approved acuity, critical equipment, clinical observation, backup services and maintenance interfaces require specialist review?'],
 theatre:['Operating and procedure space','Which procedures, equipment and overhead interfaces, clean workflow, environmental and specialist service decisions require multidisciplinary clinical review?'],
 recovery:['Recovery','Which recovery service model, observation, monitoring equipment, privacy and transfer interfaces must be confirmed?'],
 imaging:['Imaging suite','Which modality, equipment supplier interfaces, shielding assessment, environmental requirements and delivery routes require specialist confirmation?'],
 lab:['Clinical laboratory','Which laboratory processes, sample workflows, specialist risk controls and instrument/service interfaces require review?'],
 pharmacy:['Pharmacy','Which dispensing, stock conditions, security, preparation and supervised-access needs require pharmacy specialist review?'],
 sterile:['Sterile processing','Which approved processing workflow, clean/used material interfaces, equipment, cleaning and service requirements should be reviewed?'],
 isolation:['Isolation room','Which approved clinical isolation function, infection-control and specialist environmental interfaces require review without assuming prescribed conditions?'],
 ward:['Ward support','Which ward support, supplies, staff workflows and storage/interfaces should be reviewed?'],
 sanitary:['Patient sanitary room','Which assisted-use, dignity, wet finishes, equipment and sanitation needs require clinical/access specialist assessment?'],
 family:['Family consultation or respite','Which confidential communication, family dignity, comfort and accessibility needs should be considered?'],
 staff:['Staff rest and welfare','Which rest, changing, privacy, amenities and shift-work needs should be reviewed with staff?'],
 rehab:['Rehabilitation','Which therapy activities, mobility assistance, equipment, storage and accessible movement need clinician review?'],
 mental:['Quiet and mental-health support','Which user needs, therapeutic privacy, observation, sensory comfort and qualified clinical safety review apply?'],
 mortuary:['Mortuary support','Which approved care, dignity, controlled access, handling and specialist environmental requirements must be reviewed?'],
 food:['Clinical food preparation','Which food-service workflows, equipment, hygiene, delivery and specialist utility interfaces need review?'],
 laundry:['Linen handling','Which linen collection, handling, separation, equipment and support workflows require review?'],
 waste:['Waste holding','Which regulated waste streams, collection, cleaning, controlled access and specialist handling requirements need review?'],
 admin:['Healthcare administration','Which administrative, confidential records, staff workflows and communication needs should be reviewed?'],
 plant:['Hospital engineering and plant','Which equipment, continuity, maintenance, replacement and specialist service interfaces require engineering design?'],
 external:['External hospital service area','Which service arrivals, controlled deliveries, access, exposure and external infrastructure interfaces require specialist review?']
};
const hospital=Object.fromEntries(Object.entries(hospitalText).map(([id,[title,question]])=>[id,Object.freeze({id:'hospital:'+id,discipline:'Specialist',title,question,ownerHint:'Clinical planner / relevant specialist'})]));
export const ALL_ROOM_DATA_PROMPTS=Object.freeze([...common,...indoor,...external,...Object.values(sectors).flat(),...Object.values(hospital)]);
export const DISCIPLINES=Object.freeze([...new Set(ALL_ROOM_DATA_PROMPTS.map(x=>x.discipline))]);
export function promptsForRoom(sector,room){
 if(!Object.hasOwn(sectors,sector)||!['indoor','external'].includes(room.scope))throw Error('Unknown room data scope.');
 const t=room.templateId??room.id;
 return [...common,...(room.scope==='indoor'?indoor:external),...sectors[sector],...(sector==='healthcare'&&Object.hasOwn(hospital,t)?[hospital[t]]:[])];
}
