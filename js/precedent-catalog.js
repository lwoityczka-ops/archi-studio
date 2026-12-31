// Original briefing prompts, not copied standards or award text. Public source links only.
// Quantity units describe a possible measure; no precedent quantity is transferred.
export const CATALOG_REVIEWED = '2026-12-31';
const makeItem = (id, group, title, question, scope, unit, owner, priority='review') =>
  ({id,group,title,question,scope,unit,owner,priority});
const item = (group, id, title, question, scope, unit, owner, priority) =>
  makeItem(id,group,title,question,scope,unit,owner,priority);
const lit = (g, rows) => rows.map(row=>item(g,...row));

export const COMMON_ITEMS = [
 ...lit('Client & operations',[
 ['client-outcomes','Project purpose','Who benefits and what outcomes must the project deliver?','Approved project brief','—','Client / architect','critical'],
 ['user-groups','Users and capacity','Who uses the building now and in future, including vulnerable users, visitors, staff and carers?','Design population / peak users','nr','Client / operator','critical'],
 ['service-hours','Operating model','Which activities operate after hours, seasonally or simultaneously?','Operating zones and access schedule','—','Operator'],
 ['budget','Capital and lifecycle budget','What is the capital ceiling, operating allowance, contingency and escalation strategy?','Approved cost plan and lifecycle cost assumptions','—','Client / QS','critical'],
 ['growth','Future growth','What expansion, change of use or phased delivery must remain possible?','Reserved expansion area','m²','Client / architect'],
 ['stakeholders','Stakeholder participation','Who is missing from the briefing process and how will feedback be recorded?','Stakeholder engagement and approvals','—','Client / architect'],
 ]),
 ...lit('Site & statutory review',[
 ['survey','Site and legal constraints','Are the survey, title restrictions, zoning, setbacks and access assumptions independently checked?','Measured site area / survey reference','m²','Surveyor / planner','critical'],
 ['hazards','Climate and environmental risks','What flood, fire, heat, wind, soil, ecology or other hazards require specialist studies?','Risk and mitigation register','—','Civil / environmental team','critical'],
 ['heritage','Heritage and community','Could heritage, archaeology, existing communities or cultural values affect decisions?','Protected fabric / consultation scope','—','Heritage / planner'],
 ['approval','Approvals and codes','Which jurisdiction, occupancy, statutory and specialist approvals apply?','Authority and consultant approval matrix','—','Registered architect / authorities','critical'],
 ['arrivals','Arrival and mobility','How do pedestrians, cycles, accessible transport, drop-off, deliveries and emergency access coexist?','Arrival and parking provision','nr','Transport / architect','critical'],
 ]),
 ...lit('Space, building & systems',[
 ['area','Area reconciliation','What net spaces, circulation, support and gross area are needed, and which definitions govern measurement?','Agreed room schedule / area basis','m²','Architect / QS','critical'],
 ['adjacency','Adjacency and flow','Which users or activities need proximity, separation, visibility or controlled access?','Adjacency and circulation map','—','Architect / operator','critical'],
 ['inclusive','Inclusive access','How will people with differing mobility, sensory and cognitive needs use the entire journey?','Accessible routes and inclusive facilities schedule','—','Access specialist / architect','critical'],
 ['life-safety','Life safety and evacuation','Who will define occupant risk, escape, assisted evacuation and fire engineering strategy?','Fire and evacuation design brief','—','Fire engineer / authority','critical'],
 ['structure','Structure and buildability','How do span, loads, ground conditions, adaptability and available construction skills shape structure?','Structural systems and element schedule','—','Structural engineer'],
 ['envelope','Envelope and durability','How will the roof, facade, openings and waterproofing respond to climate, maintenance and exposure?','Facade area / envelope schedule','m²','Architect / envelope specialist'],
 ['comfort','Daylight, acoustics and comfort','Where are glare, noise, privacy, ventilation or temperature conflicts likely?','Comfort performance brief and test zones','—','Architect / environmental engineers'],
 ['utilities','Water, energy and resilience','What service capacities, outage scenarios, storage and backup functions must be investigated?','Utility and continuity requirements','—','MEP engineers / operator','critical'],
 ['digital','Technology and security','What connectivity, access control, privacy, communications and operational systems are needed?','Technology and systems points','nr','ICT / security specialist'],
 ['ff-e','Furniture and equipment','What equipment, furniture, finishes, storage and replacement access are needed?','Room-by-room FF&E register','nr','Client / architect / QS'],
 ['service','Back-of-house and maintenance','Where do cleaning, waste, deliveries, staff facilities and maintainable plant belong?','Support and maintenance spaces','m²','Operator / MEP'],
 ]),
 ...lit('Measurement packages — provisional scope',[
 ['measure-earth','Earthworks and ground works','What excavation, fill, retaining and substructure work is in scope, and which survey/geotechnical basis applies?','Earthworks volume by material and scope','m³','Civil / QS'],
 ['measure-structure','Structural quantities','Which structural systems require a separate measured element and material breakdown?','Structural element / material schedule','—','Structural engineer / QS'],
 ['measure-roof','Roof and waterproofing','Which roofs, membranes, gutters and waterproofing packages need measurement and detailing?','Roof and waterproofing area','m²','Architect / QS'],
 ['measure-wall','Walls, partitions and linings','Which types, finishes, heights and opening deductions will be separately measured?','Wall or partition area by type and measurement rule','m²','Architect / QS'],
 ['measure-opening','Openings and glazing','Which door, window, glazing, hardware and controlled-opening schedules are needed?','Openings by type','nr','Architect / QS'],
 ['measure-floor','Floor finishes','Which room-by-room floor finishes, transitions and special surfaces need measurement?','Net floor finish area by type','m²','Architect / QS'],
 ['measure-ceiling','Ceilings and overhead finishes','Which ceiling types, access panels and acoustic treatments require measurement?','Ceiling area by type','m²','Architect / QS'],
 ['measure-joinery','Joinery and fittings','Which built-in joinery, counters, storage and fittings must be specified separately?','Joinery and fitting schedule','nr','Architect / QS'],
 ['measure-vertical','Vertical circulation','Which lifts, stairs, ramps and related specialist packages require separate scope?','Vertical circulation systems by type','nr','Architect / engineers'],
 ['measure-plumbing','Water and sanitary systems','What plumbing fixtures, equipment and piping packages require engineered schedules?','Sanitary fixtures by type','nr','Hydraulic engineer / QS'],
 ['measure-mechanical','Mechanical services','What ventilation, heating, cooling, plant and controls must be separately designed and taken off?','Mechanical equipment register','nr','Mechanical engineer / QS'],
 ['measure-electrical','Electrical and low-voltage','What lighting, power, distribution, data and controls must be included in specialist schedules?','Electrical and low-voltage points by type','nr','Electrical engineer / QS'],
 ['measure-external','External works and landscape','What roads, paving, drainage, lighting, planting and external infrastructure require distinct measurement?','External works area by scope','m²','Civil / landscape / QS'],
 ['measure-prelim','Temporary works and preliminaries','Which mobilisation, services, protection, site logistics and provisional allowances are not captured by geometry?','Preliminaries / allowance register','—','Project manager / QS'],
 ]),
 ...lit('Delivery & performance',[
 ['carbon','Resource and carbon targets','What energy, water, embodied carbon, reuse and waste objectives will be measured?','Performance objectives and whole-life assessment scope','—','Sustainability specialist'],
 ['procurement','Procurement and construction','What phasing, site logistics, quality checks, lead times and supply constraints affect delivery?','Procurement and construction risk register','—','Project manager / contractor'],
 ['commissioning','Commissioning and handover','What systems must be tested, staff trained and records delivered before occupation?','Commissioning and handover register','—','Project manager / engineers','critical'],
 ['occupancy','Post-occupancy evaluation','How will actual user satisfaction, maintenance, running costs and performance be evaluated?','Evaluation plan and baseline','—','Client / operator'],
 ])
];
const sector = (id,label,description,rows) => ({id,label,description,items:lit(label,rows)});
export const SECTORS = [
 sector('healthcare','Healthcare & hospitals','Clinical service planning, patient and staff experience, resilient infrastructure and specialist review.',[
 ['care-model','Clinical service scope','Which services, acuity levels, referral pathways and care models are in scope?','Approved departmental service brief','—','Clinical planner / client','critical'],
 ['beds','Inpatient capacity','Which inpatient, day-care and specialist beds are required by the approved service plan?','Beds by department and type','nr','Clinical planner','critical'],
 ['arrival','Emergency and patient arrival','Which emergency, outpatient, ambulance and visitor arrival workflows require separate review?','Arrival zones and treatment interfaces','—','Clinical planner / transport','critical'],
 ['clinical-rooms','Consultation, treatment and diagnostic rooms','Which clinical rooms and equipment schedules are needed, including future technology?','Rooms by approved clinical type','nr','Clinical planner / biomedical'],
 ['theatres','Surgery and procedure suite','If applicable, which operating, recovery, preparation and support functions need specialist planning?','Procedure rooms and support spaces','nr','Clinical planner / biomedical','critical'],
 ['critical-care','Critical and specialist care','Does the service plan require high-acuity, maternity, neonatal, paediatric or isolation functions?','Specialist departments and beds','nr','Clinical planner','critical'],
 ['infection','Infection prevention','What infection prevention and control requirements must the clinical and engineering teams agree?','IPC risk and room data register','—','IPC lead / MEP','critical'],
 ['flows','Patient, staff and materials flow','How will patients, families, staff, supplies and waste move; which interfaces require controlled separation?','Validated workflow and adjacency map','—','Clinical planner / IPC','critical'],
 ['sterile','Sterile processing and logistics','What sterile supply, linen, waste, pharmacy and materials handling operations are in scope?','Logistics and sterile support spaces','m²','Clinical planner / IPC'],
 ['family','Patient dignity and family support','Where are confidential conversation, family presence, respite, child-friendly or bereavement needs addressed?','Family / privacy / respite rooms','nr','Patient representatives / architect'],
 ['staff','Staff wellbeing','What staff respite, shift change, learning and collaboration spaces are required?','Staff welfare spaces','m²','Operator / staff'],
 ['medtech','Medical equipment and digital systems','Which equipment, shielding, medical gases, communications and technology interfaces need specialist design?','Approved medical equipment / service register','nr','Biomedical / specialist engineers','critical'],
 ['continuity','Critical utilities and downtime','What continuity scenarios for power, water, HVAC, IT and maintenance must be designed and tested?','Continuity / emergency utility brief','—','MEP / facility manager','critical'],
 ['access','Wayfinding and neuroinclusive care','How will stressed, mobility-impaired and sensory-sensitive patients understand the journey?','Wayfinding and inclusive experience plan','—','Access specialist / patient representatives'],
 ['healing','Daylight and therapeutic landscape','Where can safe access to daylight, views, quiet or outdoor respite be considered?','Potential respite and landscape areas','m²','Clinical planner / landscape'],
 ['phasing','Live hospital phasing','If operating during works, how will clinical continuity and construction interface risks be reviewed?','Phasing and operational continuity plan','—','Operator / project manager','critical'],
 ['triage','Emergency assessment and observation','If emergency care is in scope, what reception, triage, assessment and observation functions does the clinical plan prescribe?','Emergency spaces by approved function','nr','Clinical planner / IPC'],
 ['imaging','Imaging and diagnostics','Which imaging modalities and related preparation, equipment and specialist support must be included?','Diagnostic rooms and modality schedule','nr','Clinical planner / biomedical'],
 ['laboratory','Laboratory and specimen handling','Does the service need pathology, specimen collection, laboratory or blood services; which risks and interfaces require specialist review?','Laboratory / collection rooms','nr','Lab planner / specialists'],
 ['pharmacy','Pharmacy and medication management','What dispensing, controlled storage, preparation and distribution functions need approved clinical planning?','Pharmacy support spaces','nr','Pharmacy lead / clinical planner'],
 ['ward-support','Ward support and nursing','What ward support, clinical workspaces, supplies, documentation and observation requirements need review?','Ward support rooms by type','nr','Nursing lead / clinical planner'],
 ['patient-sanitary','Patient sanitation and assistance','What patient dignity, accessible sanitation, assisted care and cleaning needs must be scoped?','Patient sanitary facilities by type','nr','Clinical planner / access / IPC'],
 ['rehab','Rehabilitation and allied care','Which therapy, rehabilitation, counselling and allied health services belong in the programme?','Therapy spaces by approved function','nr','Clinical planner / allied health'],
 ['mental-health','Mental health and sensory needs','What privacy, dignity, behavioural health and sensory support requirements need specialist clinical assessment?','Specialist care / respite rooms','nr','Clinical planner / specialist team'],
 ['mortuary','Bereavement and mortuary support','If required, what sensitive bereavement, mortuary and associated service functions must the clinical team plan?','Bereavement / mortuary support spaces','nr','Clinical planner / operator'],
 ['food','Patient and staff nutrition','What catering, receiving, preparation, dietary service and dining operations will be provided onsite?','Food services and related areas','m²','Dietetic / food service operator'],
 ['laundry','Linen and housekeeping','What linen, cleaning equipment, utility storage and handling functions need planned space?','Linen and housekeeping rooms','nr','Facilities / IPC'],
 ['waste','Waste and environmental management','What categories, storage, collection and treatment of waste must specialists plan and approve?','Waste management scope / rooms','nr','IPC / environmental team','critical'],
 ['management','Administration and education','What administrative, records, training, meeting, staff and research functions support care?','Administration and learning areas','m²','Client / operator'],
 ['maintenance-plant','Plant, access and servicing','What actual plant, maintenance access, change-out and isolation requirements need engineering coordination?','Plant and maintenance zones','m²','MEP / facilities','critical'],
 ['medical-gas','Medical gas and clinical services','Which approved clinical equipment and medical service requirements determine the specialist design brief?','Clinical service interfaces by approved room','nr','Medical gas / biomedical engineers','critical'],
 ['communication','Nursing communication and ICT','What communications, staff call, records, asset tracking and security functions require specialist review?','ICT and clinical communications points','nr','Clinical ICT / biomedical'],
 ['clinical-finish','Clinical room finishes','Which room functions require specialist cleaning, durability, infection prevention and material assessments?','Clinical finishes schedule by room type','m²','IPC / architect / QS'],
 ['specialist-door','Clinical openings and transport','What patient transport, equipment movement, controlled access and fire-rated opening requirements must be coordinated?','Clinical door and hardware schedule','nr','Architect / clinical / fire'],
 ['external-support','Hospital site and service capacity','What visitor, staff, ambulance, delivery and emergency vehicle provisions and accessible outdoor routes need specialist assessment?','Arrival, transport and service capacity register','—','Transport / clinical planner','critical'],
 ['commission-clinical','Clinical commissioning','Which equipment, room systems, training and operational readiness checks must be completed before service starts?','Clinical readiness and commissioning register','—','Operator / clinical / engineers','critical'],
 ['local-health','Health facility approvals','Which current national/provincial health, licensing and specialist requirements apply to this service?','Clinical governance and authority approval matrix','—','Clinical planner / authorities','critical'],
 ]),
 sector('education','Schools & learning','Learning model, child safeguarding, inclusive facilities and shared spaces.',[
 ['pedagogy','Learning model','What teaching practices and group sizes must spaces support?','Learning rooms by type','nr','School leadership','critical'],
 ['age','Age and developmental stages','Which ages and sensory needs need distinct environments?','Age-group activity zones','nr','Educators'],
 ['outdoor','Outdoor and play','What protected indoor-outdoor play and learning settings are needed?','Play and outdoor learning areas','m²','Landscape / school'],
 ['safeguard','Safeguarding and arrival','What supervision, pick-up, access and safeguarding policies shape arrival and circulation?','Safeguarding review','—','School / safeguarding lead','critical'],
 ['quiet','Inclusion and quiet','Where are quiet, specialist learning, accessibility and wellbeing spaces required?','Support spaces','nr','Educators / access specialist'],
 ['special','Specialist teaching','Which science, art, technology, music, library and other specialist spaces are necessary?','Specialist teaching room schedule','nr','School / specialists'],
 ['sanitary','Daily support','What age-appropriate sanitation, catering, staff and storage needs apply?','Support and sanitation schedule','nr','School / architect'],
 ['shared','Community use','How will events, sport and community access work outside regular school hours?','Shared spaces and access control plan','—','School / community'],
 ]),
 sector('housing','Housing & residential','Dignified living, affordability, flexible households and long-term operating costs.',[
 ['mix','Household mix','Who will live here and what dwelling types, sizes and tenure are needed?','Units by dwelling type','nr','Client / housing planner','critical'],
 ['privacy','Privacy and transition','How do public, shared and private areas support safety, dignity and belonging?','Private and shared outdoor area','m²','Architect / residents'],
 ['living','Daily living','What storage, laundry, cooking, home-working and visitor needs are commonly overlooked?','Dwelling room / storage schedule','nr','Residents / architect'],
 ['afford','Affordability over time','How will rent or ownership, utilities and maintenance remain affordable?','Affordability and lifecycle model','—','Client / QS','critical'],
 ['energy','Thermal comfort','What local overheating, ventilation, heating and envelope criteria should be measured?','Performance design brief','—','Environmental engineer'],
 ['access','Aging and adaptable homes','Which adaptable homes and step-free connections should be included?','Adaptable dwelling count','nr','Access specialist'],
 ['common','Shared amenities','What play, communal, social, refuse, bicycle and laundry areas suit residents?','Shared amenity area','m²','Housing operator'],
 ['management','Management and upkeep','Who maintains common spaces and handles repair access, security and future changes?','Operational plan','—','Housing manager'],
 ]),
 sector('workplace','Workplace & commercial','Flexible work, tenant demands, public interface and resource efficiency.',[
 ['occupancy','Work patterns','What headcount, hybrid work and shift patterns determine the actual workplace brief?','Work points by type','nr','Tenant / client','critical'],
 ['focus','Focus and collaboration','Which quiet, meeting, confidential and social settings support work?','Meeting / focus rooms','nr','Tenant / architect'],
 ['tenant','Tenant adaptability','What subdivision, fit-out, floor loading and service flexibility is anticipated?','Tenant zones / lettable area','m²','Leasing / engineers'],
 ['arrival','Reception and visitors','How should visitors, security, reception and waiting interact?','Reception and meeting areas','m²','Tenant / security'],
 ['comfort','Comfort and wellbeing','What daylight, glare, acoustics, air quality, wellness and inclusion matters most?','Comfort and wellbeing programme','—','Tenant / MEP'],
 ['amenity','Employee amenities','What changing, bicycle, wellness, break and food spaces support people?','Amenity areas','m²','Tenant / operator'],
 ['tech','Technology and continuity','What connectivity, data, critical systems and backup functions are necessary?','Technology and resilience brief','—','ICT / MEP','critical'],
 ['operation','Operations and lease boundaries','Who maintains shared plant and services, and what metering is required?','Service / metering schedule','nr','Facilities / leasing'],
 ]),
 sector('culture','Culture, museums & libraries','Collections, learning, exhibition, performance and public participation.',[
 ['programme','Visitor programme','Which exhibits, collections, events, workshops and learning formats are intended?','Programme and gallery areas','m²','Curator / client','critical'],
 ['collections','Collections care','What storage, environmental and conservation needs require specialist review?','Collections and storage areas','m²','Conservator / MEP','critical'],
 ['access','Visitor journey','How will visitors with different ages, abilities and languages interpret the space?','Visitor experience plan','—','Access / curator'],
 ['loading','Art and goods logistics','What vehicle access, delivery path, handling and temporary storage are necessary?','Loading and handling spaces','m²','Museum operator'],
 ['events','Event flexibility','How can displays, performances, events and workshops change over time?','Flexible event and learning zones','nr','Curator / operator'],
 ['light','Light and acoustics','Which exhibits or activities need controlled lighting, noise or vibration?','Environmental zones and criteria','—','Conservator / specialists'],
 ['public','Community participation','How will communities shape interpretation and ongoing programming?','Engagement plan','—','Client / community'],
 ['support','Amenities and support','Which toilets, retail, cafe, staff, conservation and back-of-house functions are needed?','Support space schedule','m²','Operator'],
 ]),
 sector('hospitality','Hotels, resorts & leisure','Guest journey, operational efficiency and local place identity.',[
 ['rooms','Guest room mix','Which accommodation types, room counts and accessible rooms fit the market and operator brief?','Keys by room type','nr','Hotel operator','critical'],
 ['arrival','Guest arrival','How do arrival, luggage, reception, waiting and guest mobility work?','Guest arrival areas','m²','Hotel operator'],
 ['experience','Guest experience','What local culture, views, privacy and seasonal experiences matter to guests?','Experience and amenity programme','—','Client / operator'],
 ['food','Food and events','What kitchens, dining, bars, banqueting and catering back-of-house are needed?','Food and event area','m²','F&B operator'],
 ['housekeeping','Housekeeping flow','Where are laundry, linen, housekeeping, storage, refuse and delivery functions?','Operational support area','m²','Hotel operator'],
 ['wellness','Wellness and activities','What recreation, pools, spa, landscape or family facilities are justified?','Leisure and wellness areas','m²','Operator / specialists'],
 ['operations','Staff and service','What staff, service lifts, maintenance routes and security zones are required?','Staff and service area','m²','Operator / MEP'],
 ['season','Seasonality and resilience','What seasonal load, water scarcity, outage and business continuity scenarios affect investment?','Operating / resilience plan','—','Operator / MEP','critical'],
 ]),
 sector('transport','Transport & mobility','Passenger experience, multimodal access and resilient operations.',[
 ['demand','Passenger demand','What modes, peak loads, passenger profiles and service patterns define the brief?','Peak passenger planning basis','nr','Transport planner','critical'],
 ['transfer','Interchanges','How will passengers move between modes, ticketing, waiting and destinations?','Transfer routes and waiting area','m²','Transport operator'],
 ['inclusive','Inclusive mobility','What step-free, tactile, sensory, assistance and accessible information needs exist?','Inclusive passenger journey review','—','Access / operator','critical'],
 ['operations','Operations and service','What staff, control, cleaning, maintenance, service and emergency functions are necessary?','Operational rooms','nr','Transport operator'],
 ['queue','Queues and disruption','What disruption, peak queueing and emergency scenarios must be simulated by specialists?','Capacity and disruption brief','—','Transport / fire specialists','critical'],
 ['climate','Weather and microclimate','Where are shade, rain shelter, wind protection and drainage needed?','Shelter area','m²','Architect / engineers'],
 ['public','Public realm and integration','How will the station connect to streets, neighbourhoods and local culture?','Public realm / connection works','m²','Urban designer / community'],
 ['systems','Information and infrastructure','Which signage, communications, ticketing, utilities and phased works are required?','Systems and interfaces register','—','Operator / MEP'],
 ]),
 sector('production','Industrial, logistics & infrastructure','Process flows, equipment, environmental controls and safe operations.',[
 ['process','Operations and process','What are the production or logistics stages, capacities and process constraints?','Process equipment schedule','nr','Process engineer / operator','critical'],
 ['goods','Goods movement','How do incoming, storage, production and dispatch flows interact?','Storage and dispatch area','m²','Logistics specialist'],
 ['equipment','Equipment and loads','What equipment footprints, loads, replacement paths and servicing need specialist design?','Equipment and servicing schedule','nr','Process / structural engineers','critical'],
 ['hazard','Hazards and permits','What process-material, environmental, occupational and fire risks need specialist assessment?','Hazard and permit register','—','Safety / process specialists','critical'],
 ['staff','Staff welfare','What changing, sanitation, respite and office accommodation is required?','Staff facilities area','m²','Operator'],
 ['utilities','Utilities and emissions','What resource demand, waste, drainage and environmental controls need verification?','Process utility and environmental brief','—','Process / environmental engineers'],
 ['access','Visitors and site separation','If visitors are welcome, how will their experience coexist with controlled operations?','Visitor and operational interface plan','—','Operator / security'],
 ['growth','Expansion and downtime','How will plant change, expansion and staged construction avoid undue operational disruption?','Expansion and shutdown plan','—','Operator / engineers'],
 ]),
 sector('sport','Sport & recreation','Inclusive activity, athlete and spectator experience, compact facilities.',[
 ['activity','Activities and levels','Which sports, recreation programmes and participation levels are intended?','Activity spaces by type','nr','Sports operator','critical'],
 ['capacity','Participants and spectators','How many participants, teams and spectators will attend in peak scenarios?','Capacity by programme','nr','Operator / transport'],
 ['courts','Specialist activity design','Which playing areas, surfaces, equipment and sport-body requirements need confirmation?','Activity surface area','m²','Sports specialist'],
 ['wet','Aquatic and wet areas','If included, what water treatment, changing and humidity controls require specialist design?','Wet programme / plant register','—','Aquatics / MEP','critical'],
 ['change','Changing and inclusion','What accessible and privacy-sensitive changing, toilets and showers are needed?','Changing and welfare spaces','nr','Operator / access specialist'],
 ['users','Spectator and participant flow','How do participant, spectator, staff, equipment and emergency routes interact?','Flow and access review','—','Operator / fire specialist','critical'],
 ['support','Training and support','What storage, first aid, staff, coaching, food and maintenance facilities are needed?','Support area','m²','Operator'],
 ['events','Flexible events','Can scheduling, acoustics, conversion, equipment storage and access support multiple uses?','Event conversion plan','—','Operator / architect'],
 ]),
 sector('retail','Retail & mixed-use','Customer experience, tenant mix, integration and service logistics.',[
 ['mix','Tenant and use mix','Which anchor, small retailer, food, community and mixed-use spaces are intended?','Lettable area by use','m²','Leasing / client','critical'],
 ['customer','Customer journey','How do visitors arrive, orient, browse, rest and access other uses?','Public circulation and wayfinding','—','Retail operator'],
 ['frontage','Frontage and display','What street activation, shopfront and signage constraints support tenants?','Shopfront length','m','Leasing / architect'],
 ['service','Deliveries and waste','What deliveries, freight lifts, refuse and service access must coexist with customers?','Loading and service area','m²','Retail operator'],
 ['food','Food and shared amenities','What catering, extraction, grease/waste, toilets and social spaces need specialist review?','Food / amenity areas','m²','Operator / MEP'],
 ['safety','Crowd and emergency review','Who will assess peak events, accessibility, evacuation and security requirements?','Crowd and emergency design brief','—','Fire / access / security','critical'],
 ['tenant','Tenant fit-out flexibility','What subdivision, services, metering and future fit-out flexibility are required?','Tenant service points','nr','Leasing / MEP'],
 ['operation','Operating economics','How will energy, maintenance, occupancy and public realm management be budgeted?','Operational cost plan','—','Client / QS'],
 ]),
 sector('heritage','Heritage & adaptive reuse','Conservation, condition evidence and contemporary use without losing significance.',[
 ['significance','Significance and approvals','Which protected elements and cultural values must be conserved and which approvals apply?','Significance and authority register','—','Heritage specialist / authority','critical'],
 ['condition','Condition and survey','What measured surveys, material studies and damage assessments are needed?','Surveyed fabric / condition register','—','Surveyor / conservator','critical'],
 ['retention','Retention and intervention','Which elements are retained, repaired, reversible or proposed for change?','Retained / repaired fabric area','m²','Heritage architect'],
 ['craft','Traditional craft','What traditional techniques, supply, skills and test repairs are necessary?','Repair samples and craft packages','nr','Conservator / contractor'],
 ['use','New use and services','How can proposed use, access and services work without undermining significant fabric?','Adaptation and services design brief','—','Architect / MEP'],
 ['hazards','Resilience and protection','What fire, water, climate and structural risks require conservation-compatible solutions?','Risk and protection plan','—','Heritage / engineers','critical'],
 ['documentation','Archive and interpretation','How will original evidence, interventions and history be recorded and interpreted?','Archival and interpretation scope','—','Heritage specialist'],
 ['maintenance','Long-term stewardship','Who will maintain, monitor and fund the asset and how will repair knowledge be retained?','Conservation management plan','—','Owner / conservator'],
 ]),
 sector('community','Civic, community & worship','Shared belonging, participation, assembly, dignity and accessible use.',[
 ['groups','Community needs','Which communities, groups, ages and cultural practices should shape the programme?','Stakeholder and programme brief','—','Community / client','critical'],
 ['gather','Gathering and assembly','What gathering, worship, learning, meeting and multipurpose activities are needed?','Assembly and meeting area','m²','Client / operator'],
 ['ceremony','Ceremony and privacy','If applicable, what ceremony, acoustics, privacy, orientation or cultural requirements apply?','Cultural / religious requirements','—','Community representatives'],
 ['shared','Inclusive common space','What accessible, welcoming indoor and outdoor spaces enable participation?','Shared public area','m²','Community / access specialist'],
 ['support','Daily support','What kitchens, storage, ablutions, administration and maintenance spaces are needed?','Support spaces','nr','Operator'],
 ['access','Independent and after-hours use','How will different groups book, access and secure spaces without conflict?','Operating and access plan','—','Operator'],
 ['capacity','Assembly safety','Who will assess peak gatherings, accessible evacuation and emergency access?','Assembly and safety brief','—','Fire / access specialists','critical'],
 ['maintenance','Sustainable stewardship','Who will own, fund, clean and maintain the facility over time?','Operating and maintenance plan','—','Client / operator'],
 ]),
 sector('research','Research & laboratories','Scientific workflows, maintainable specialist infrastructure and collaboration.',[
 ['science','Research programme','Which disciplines, experimental methods and access policies are planned?','Lab and research room schedule','nr','Research lead','critical'],
 ['equipment','Equipment and interfaces','What specialised equipment, vibration, servicing and replacement access need verification?','Scientific equipment register','nr','Research / biomedical engineers'],
 ['risk','Specialist safety','What laboratory hazards, containment and regulatory requirements must specialists determine?','Laboratory safety and approvals brief','—','Lab safety / specialist engineers','critical'],
 ['zones','Research flow','Which sample, staff, visitor, waste and material workflows need reviewed separation?','Lab workflow and adjacency map','—','Lab planner / safety','critical'],
 ['flex','Adaptation','How should modules, utilities and floor structure support evolving experiments?','Flexible laboratory area','m²','Lab planner / MEP'],
 ['collab','Collaboration','Where can researchers meet, teach or work quietly away from controlled areas?','Write-up and collaboration area','m²','Research lead'],
 ['support','Support and storage','What preparation, technician, storage, maintenance and shared equipment rooms are needed?','Support space schedule','nr','Lab planner'],
 ['continuity','Critical systems','What environmental monitoring, backup, metering and downtime constraints must be validated?','Critical systems and continuity plan','—','Lab / MEP','critical'],
 ]),
 sector('landscape','Landscape & public realm','Ecology, water, community access and long-term landscape management.',[
 ['ecology','Baseline ecology','What existing habitats, soils, trees, watercourses and protected species need survey?','Ecological survey area','m²','Ecologist / surveyor','critical'],
 ['water','Water and flood risk','What hydrology, drainage, flood and drought risks require specialist modelling?','Water-management study area','m²','Hydrologist / civil engineer','critical'],
 ['paths','Accessible paths','How will inclusive routes, resting places and connections respond to levels and weather?','Path length','m','Landscape / access specialist'],
 ['program','Public activities','What play, exercise, social, quiet and seasonal uses are appropriate?','Programme and activity zones','m²','Community / landscape'],
 ['plant','Planting and biodiversity','What native or adapted planting, habitat and establishment requirements are appropriate?','Planting area','m²','Landscape / ecologist'],
 ['amenity','Public amenities','What seating, shade, lighting, wayfinding, sanitation and waste provisions are needed?','Public furniture and amenity count','nr','Landscape / operator'],
 ['resilience','Seasonal access and safety','How will operators manage weather, seasonal changes, closure and emergency scenarios?','Risk and seasonal operations plan','—','Operator / specialists','critical'],
 ['upkeep','Long-term maintenance','What irrigation, habitat care, maintenance access, replacement and funding are planned?','Landscape management plan','—','Owner / landscape'],
 ])
];
export const sectorItems = id => SECTORS.find(s=>s.id===id)?.items || [];
const AIA='https://www.aia.org/design-excellence/award-winners/';
const WAF='https://worldarchitecturefestival.com/waf2026/en/page/winners-2025';
const WAF26='https://www.worldarchitecturefestival.com/WAF2026/en/page/2026-winners';
const AKDN='https://the.akdn/en/news-release/winners-of-the-2025-aga-khan-award-for-architecture-announced';
const SAIA='https://www.saia.org.za/post/saia-pulse-issue-08-06-26';
const award=(label,url)=>({kind:'award',label,url});
const project=(label,url)=>({kind:'project',label,url});
const lesson=(id,title,question,scope,unit,owner)=>({id,title,question,scope,unit,owner});
const rec=(id,sector,title,place,awardName,year,observation,sources,lessons,architect='')=>({
 id,sector,title,place,architect,award:awardName,year,observation,sources,lessons,reviewed:CATALOG_REVIEWED
});
export const PRECEDENTS = [
 rec('prestige-university','education','Prestige University','Indore, India','World Architecture Festival — World Building of the Year',2026,
 'The WAF judges recognised the building’s shaded courtyard arrangement and the response to local heat through natural ventilation.',
 [award('WAF 2026 overall winners',WAF26),award('WAF festival jury summary','https://worldarchitecturefestival.com/WAF2026/en/page/home')],[
 lesson('climate','Climate as a design driver','What locally validated passive strategies could make learning spaces comfortable in the hottest conditions?','Climate and comfort studies','—','Environmental engineer / architect'),
 lesson('courtyards','Make shared space work harder','Which sheltered shared spaces can support learning, rest and informal exchange?','Outdoor / sheltered learning area','m²','Client / architect')],'Sanjay Puri Architects'),
 rec('heartland-whole-health','healthcare','Heartland Whole Health Institute','Bentonville, USA','World Architecture Festival — Completed Buildings: Health',2026,
 'This wellness and education institute on an arts campus connects its public programme with nature and regional material character. It is not an acute hospital.',
 [award('WAF 2026 health winner',WAF26),project('Institute visitor and architecture account','https://heartlandwholehealth.org/visitors')],[
 lesson('wellness','Connect wellbeing with community','Where would a non-clinical public education or wellbeing programme be appropriate for the project?','Public education / wellness spaces','nr','Operator / client'),
 lesson('nature','Recognise local landscape','How could design and landscape support a welcoming arrival without assuming any clinical outcome?','Arrival and landscape interface area','m²','Architect / landscape')],'Marlon Blackwell Architects'),
 rec('klaff-sports-centre','sport','Klaff Family Sports Centre','Johannesburg, South Africa','World Architecture Festival — Completed Buildings: Sport',2026,
 'The school sports project expanded an initially modest brief into a wider community and activity setting, using a participatory design process.',
 [award('WAF 2026 sport winner',WAF26),project('Hubo Studio project listing','https://architizer.com/projects/king-david-sports-center/')],[
 lesson('consult','Engage users early','Which students, coaches, staff and community groups should help define the sports brief?','Participation plan','—','School / sports operator'),
 lesson('scope','Plan beyond the playing surface','What recovery, social, support and active-use spaces are required by actual users?','Sports support and social spaces','m²','Sports operator')],'Hubo Studio'),
 rec('sydney-fish-market','retail','Sydney Fish Market','Sydney, Australia','World Architecture Festival — Completed Buildings: Mixed-use',2026,
 'A working fish market was opened up to the waterfront, adding public spaces, retail and dining while preserving its market function.',
 [award('WAF 2026 mixed-use winner',WAF26),project('Infrastructure NSW completed project','https://www.infrastructure.nsw.gov.au/projects-nsw/completed/new-sydney-fish-market/')],[
 lesson('logistics','Balance trade and public experience','What service, hygiene, goods and visitor interfaces require coordination?','Market goods and visitor interface plan','—','Market operator / specialists'),
 lesson('waterfront','Treat the public edge as an asset','How can the project connect to existing walking routes and support welcoming public space?','Public open space and connection area','m²','Urban designer / operator')],'3XN/GXN, BVN and Aspect Studios'),
 rec('tcc-daka-recycling','production','TCC DAKA Renewable Resource Recycling Center','Heping Village, Taiwan','World Architecture Festival — Completed Buildings: Production, energy and logistics',2026,
 'The recycling facility pairs resource recovery with public terraces, exhibitions and environmental learning, treating industry as part of a broader civic setting.',
 [award('WAF 2026 production winner',WAF26),project('KPF project account','https://www.kpf.com/news/tcc-daka-rrrc-wins-architectural-record-award')],[
 lesson('resource-loop','Explore resource recovery','Which verified waste streams, recovery processes and resource targets are relevant to the client’s operation?','Resource and process study','—','Process / environmental engineers'),
 lesson('education','Consider public learning carefully','What interpretation could be offered with specialist-reviewed separation from industrial hazards?','Public education scope','—','Operator / safety')],'KPF'),
 rec('richmond-childrens-tower','healthcare','Children’s Hospital of Richmond at VCU — Children’s Tower','Richmond, USA','AIA Healthcare Design Award',2024,
 'Scattered paediatric services were brought together; children and families shaped the interiors. Distinct age-related activity spaces and provision for expansion were part of the scheme.',
 [award('AIA project and jury record',AIA+'childrens-hospital-richmond-vcus-childrens-tower')],[
 lesson('family-voice','Involve children and families','How will patients, carers and staff shape the brief before concepts are fixed?','Engagement and design feedback plan','—','Clinical planner / client'),
 lesson('teen-play','Age-specific respite','Have older children, small children and visiting siblings been considered separately?','Dedicated play / teen / family rooms','nr','Clinical planner'),
 lesson('growth','Design for future capacity','Which departments should be able to expand without major interruption?','Reserved future expansion area','m²','Client / clinical planner')],'HKS'),
 rec('kyabirwa-surgical','healthcare','Kyabirwa Surgical Center','Kyabirwa, Uganda','AIA Healthcare Design Award',2026,
 'A rural surgical campus uses solar energy, locally available materials and a climate-conscious response where utility access is constrained.',
 [award('AIA 2026 recipients',AIA+'healthcare-design-award-2026')],[
 lesson('continuity','Design for constrained infrastructure','Which essential services and utility outage scenarios must be considered from the beginning?','Critical utility continuity and maintenance plan','—','MEP / clinical planner'),
 lesson('local-material','Local repair and supply','Which materials and components can be maintained locally without compromising clinical needs?','Material and replacement supply strategy','—','Architect / operator')]),
 rec('hope-plaza','healthcare','Hope Plaza, City of Hope Comprehensive Cancer Center','Duarte, USA','AIA Healthcare Design Award',2026,
 'Outpatient cancer services are brought together in one setting, with natural light and landscaped spaces supporting the experience of patients.',
 [award('AIA 2026 recipients',AIA+'healthcare-design-award-2026')],[
 lesson('journey','Reduce fragmented appointments','Can visits across departments be linked into a more understandable journey?','Patient journey and appointments interface map','—','Clinical planner / patient reps'),
 lesson('respite','Offer dignified waiting and respite','What private and quiet places are needed during long visits?','Waiting / quiet respite area','m²','Patient reps / architect')]),
 rec('redhill-early-learning','education','Redhill Early Learning Centre','Sandton, South Africa','Corobrik SAIA Award for Excellence',2026,
 'The jury noted an exploratory child-scale environment informed by Reggio Emilia pedagogy, with changes in light, scale and spatial character.',
 [award('SAIA project and jury account','https://www.saia.org.za/work/redhill-early-learning-centre')],[
 lesson('child-scale','Make spatial exploration meaningful','Which discovery activities can the learning environment support in an age-appropriate way?','Exploratory learning / sensory zones','nr','Educators / architect'),
 lesson('sensory','Consider sensory experience','How will sound, lighting and material texture support different learners?','Sensory design review and sample schedule','—','Educators / access specialist')],'Hubo Studio'),
 rec('goldsmith-street','housing','Goldsmith Street','Norwich, UK','RIBA Stirling Prize',2019,
 'Social housing terraces and flats used passive solar principles and pursued Passivhaus certification, with play access away from cars.',
 [award('RIBA housing report','https://www.architecture.com/-/media/GatherContent/Paywalled-resource-with-many-PDFs-VPC/Additional-Documents/Homes-for-all-council-housing-reportpdf.pdf'),project('RIBA practice project record','https://find-an-architect.architecture.com/mikhail-riches/london/goldsmith-street')],[
 lesson('running-cost','Design for lower running costs','What verified energy and affordability targets fit local climate and residents?','Thermal and operational cost targets','—','Housing client / energy specialist'),
 lesson('play-route','Support car-free play','Could shared play and pedestrian routes be protected from vehicle conflict?','Shared play / pedestrian area','m²','Architect / transport')],'Mikhail Riches'),
 rec('beach-green-dunes','housing','Beach Green Dunes III','Queens, USA','AIA Housing Award',2026,
 'Affordable housing combines a flood-aware approach with Passive House design, geothermal and solar systems, and a transit-facing public space.',
 [award('AIA 2026 housing recipients',AIA+'housing-award-2026')],[
 lesson('hazards','Combine affordability and hazard planning','What local climate and flood risks threaten residents and building operations?','Climate risk and resilience study','—','Civil / environmental team'),
 lesson('public-space','Consider transit and shared life','What shared gathering spaces and connections to amenities suit the community?','Shared outdoor / transit interface area','m²','Housing planner / landscape')]),
 rec('northlake-commons','workplace','Northlake Commons','Seattle, USA','AIA Architecture Award',2026,
 'A former industrial site now contains offices using mass timber, light industrial space and public amenities that connect to the waterfront.',
 [award('AIA 2026 architecture recipients',AIA+'architecture-award-2026')],[
 lesson('brownfield','Investigate the site before reuse','What remediation, existing infrastructure and structural implications need study?','Site investigation / retained asset scope','—','Environmental and structural team'),
 lesson('public-work','Connect workplace and public life','How can public amenities and tenant zones coexist with operational needs?','Shared interface area','m²','Client / leasing')]),
 rec('yale-peabody','culture','Yale Peabody Museum','New Haven, USA','AIA Architecture Award',2026,
 'A historic museum was renovated and extended around a new gallery, with research made visible and learning spaces added.',
 [award('AIA 2026 architecture recipients',AIA+'architecture-award-2026')],[
 lesson('visible-research','Reveal the work behind exhibits','Which research or collection activities could be interpreted for visitors without compromising conservation?','Curated viewing / interpretation areas','m²','Curator / conservator'),
 lesson('learning','Integrate learning and historic fabric','What new learning spaces can coexist with existing building significance?','Learning and retained spaces','m²','Curator / heritage')]),
 rec('majara-residence','hospitality','Majara Residence and Community Redevelopment','Hormuz Island, Iran','Aga Khan Award for Architecture',2025,
 'Visitor accommodation responds to an island’s distinctive landscape and forms part of a broader local tourism and community programme.',
 [award('Aga Khan Award 2025 official jury announcement',AKDN)],[
 lesson('identity','Ground the experience in place','How can local people, crafts and landscape inform a distinct guest experience?','Local stakeholder and material procurement brief','—','Client / community'),
 lesson('shared-economy','Connect tourism to local livelihoods','Which guest services or activities can be delivered with local partners?','Guest / community activity spaces','nr','Operator / community')],'ZAV Architects'),
 rec('mukilteo-terminal','transport','Mukilteo Multimodal Ferry Terminal','Mukilteo, USA','AIA Architecture Award',2023,
 'The terminal recognises community engagement, place identity and environmental issues in transport infrastructure.',
 [award('AIA project record',AIA+'mukilteo-multimodal-ferry-terminal')],[
 lesson('culture','Recognise local culture','Whose knowledge and traditions should inform the public terminal experience?','Engagement and interpretation brief','—','Community / operator'),
 lesson('intermodal','Treat interchange as civic space','Can transfer and waiting space do more than move people through efficiently?','Public / waiting interface area','m²','Transport / urban designer')]),
 rec('quinta-adorigo','production','Quinta de Adorigo Winery','Douro, Portugal','World Architecture Festival — Completed Buildings winner',2025,
 'The winery combines a working production facility with visitor experience and a response to the terraced wine landscape. The project owner describes visitors being able to observe production.',
 [award('WAF 2025 completed building winners',WAF),project('Project owner architecture account','https://quintadeadorigo.com/en/architecture/')],[
 lesson('process-form','Let the process inform the building','Which actual process stages, site levels and equipment interfaces should determine spatial organisation?','Reviewed process and equipment map','—','Process engineer'),
 lesson('viewing','Visitor experience without process conflict','Could interpretation be offered without disrupting operations or exposing visitors to hazards?','Controlled visitor area','m²','Operator / safety')],'Atelier Sérgio Rebelo'),
 rec('hiwa-recreation','sport','Hiwa Recreation Centre','Auckland, New Zealand','SCUP/AIA-CAE Excellence in Architecture — Honor',2026,
 'On a compact campus site, recreation functions are stacked vertically. The jury recognised how the design relates to Māori culture, the city and student life.',
 [award('SCUP jury and project account','https://www.scup.org/award-winner/hiwa-recreation-centre/')],[
 lesson('stack','Explore compact activity arrangements','Can valuable outdoor space be retained by rethinking the arrangement of activities?','Area and vertical circulation options','m²','Architect / sport specialist'),
 lesson('place','Make culture integral','Which local values and user voices should inform orientation, identity and use?','Community engagement and interpretation','—','Client / community')],'Warren and Mahoney + MJMA Architecture & Design'),
 rec('central-nakhon','retail','Central Nakhon Pathom','Nakhon Pathom, Thailand','World Architecture Festival — Completed Buildings winner',2025,
 'A shopping centre draws on the city’s historic landmark and interprets it in contemporary architecture, including public access and facade character.',
 [award('WAF 2025 completed building winners',WAF),project('Architect project account','https://www.stu-d-o.com/project/central-nakhon-pathom/')],[
 lesson('regional-identity','Respect regional identity','Which aspects of local urban culture can inform public gathering and architecture without superficial imitation?','Local identity and public interface brief','—','Architect / community'),
 lesson('multi-arrival','Plan arrival as part of retail experience','How do distinct arrival routes connect to the intended retail and public uses?','Entrance and public connection schedule','nr','Retail / transport')],'Stu/D/O Architects'),
 rec('mosterts-mill','heritage','Mostert’s Mill','Cape Town, South Africa','Corobrik SAIA Award of Excellence',2026,
 'The historic mill required restoration after a 2021 fire. The architect documented earlier repairs and collaboration with the mill’s friends group.',
 [award('SAIA 2026 Awards of Excellence',SAIA),project('Gabriel Fagan Architects project history','https://www.gabrielfaganarchitects.com/mostert-s-mill')],[
 lesson('history','Preserve evidence of craft and interventions','What original records and traditional skills must underpin conservation decisions?','Archive, survey and craft work packages','—','Heritage specialist'),
 lesson('stewardship','Plan ongoing stewardship','Who will care for historic fabric, manage risk and transmit repair knowledge?','Stewardship and maintenance plan','—','Owner / heritage team')],'Gabriel Fagan Architects'),
 rec('west-wusutu','community','West Wusutu Village Community Centre','Hohhot, China','Aga Khan Award for Architecture',2025,
 'The centre uses recovered brick and provides space for cultural and social life among residents and artists from diverse communities.',
 [award('Aga Khan Award 2025 jury announcement',AKDN)],[
 lesson('shared-space','Design across different community needs','Which groups require meeting, cultural and everyday social space?','Multipurpose and shared social room count','nr','Community / operator'),
 lesson('reuse','Assess feasible material reuse','What reclaimed materials can be sourced, tested and maintained locally?','Recovered material assessment','—','Architect / contractor')],'Inner Mongolian Grand Architecture Design Co., Ltd'),
 rec('uconn-science','research','University of Connecticut — Science 1 Research Center','Storrs, USA','AIA Education Facility Design Award',2024,
 'A materials-science research building responds to a difficult topography and incorporates connections to the natural landscape, serving university and industry users.',
 [award('AIA project record','https://www.aia.org/index.php/design-excellence/award-winners/university-connecticut-science-1-research-center')],[
 lesson('site','Work with the topography','Can laboratory and infrastructure needs be reconciled with site conditions and the outdoor environment?','Site interface and earthworks studies','—','Lab planner / civil'),
 lesson('partners','Brief for collaboration across institutions','What shared research spaces and access protocols are appropriate for academic and industry partners?','Shared research / meeting area','m²','Research lead')],'Payette'),
 rec('xinjiang-river','landscape','Embracing Flood — Xinjiang River Ecological Corridor','Shangrao, China','World Architecture Festival — Landscape of the Year',2025,
 'A degraded floodplain was repurposed as an ecological and recreational corridor, with landscape strategies that accommodate seasonal changes in water levels.',
 [award('WAF 2025 overall winners',WAF),project('Project design account','https://expo.landscape.cn/en/project/detail/4763.html')],[
 lesson('flood','Design with seasonal water','Which landscape functions can tolerate changing water levels, subject to verified hydrology and safety analysis?','Flood and landscape feasibility study','—','Hydrologist / landscape'),
 lesson('habitat','Combine ecology and accessible public use','Where should habitat be protected and where is public access appropriate?','Habitat / recreation zoning area','m²','Ecologist / landscape')],'Turenscape')
];
