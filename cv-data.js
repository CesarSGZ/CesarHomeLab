// César's CV as data. The page, the printable CV, the PDF, the contact card and
// the tests all read this file. After a change run `node scripts/build-cv.mjs`.
//
// Dates are calendar months ('YYYY-MM') and both ends count. Nothing here says
// "present" by hand: a role is next, current or past depending on the day the
// page is opened, so durations and texts move on their own.

export const TZ = 'Europe/Berlin';

export const PERSON = {
  name: 'César Solla González',
  email: 'cesarsollagonzalez@gmail.com',
  linkedin: 'https://www.linkedin.com/in/cesarsgz/',
  site: 'https://cesar-solla.pages.dev/'
};

export const ROLES = [
  {
    id: 'avionics', discipline: 'systems', side: 'Avionics', start: '2027-02', end: null, employer: 'Airbus Defence and Space', group: 'airbus', place: 'Manching, Germany',
    title: 'Avionics Systems Engineer', scope: 'Tornado, Eurodrone and Ravenstorm', skip: 1, // on the page the three aircraft say the first point
    line: 'The systems that let an aircraft sense, decide and talk to others. Three aircraft at three moments of their lives: a veteran strike jet, an uncrewed aircraft in development and a new combat drone.',
    points: [
      'Avionics systems engineering for Tornado, Eurodrone and Ravenstorm in the Manching team.',
      'Eurodrone experience from day one: requirements, interfaces with electrical and avionics systems, and verification.',
      'The programme view included: what a technical decision does to the plan, the budget and the risks.'
    ],
    tags: ['Avionics systems', 'Interfaces', 'Integration and test', 'Requirements and V&V']
  },
  {
    id: 'programme', discipline: 'programme', side: 'Programme', start: '2024-04', end: '2027-01', employer: 'Airbus Defence and Space', group: 'airbus', place: 'Getafe, Spain',
    title: 'Project Management Office', scope: 'A330 MRTT and strategic R&D programmes',
    line: 'The tanker that keeps other aircraft flying, and the research that comes after it. People, plan, money and risks in one picture.',
    points: [
      'Programme execution for the A330 MRTT, including the UAE fleet: actions, risks, budgets, schedules and deliverables.',
      'Business cases, product roadmaps and the reports that senior management uses to decide.',
      'Delegate for the Integrated Product Roadmap of tanker, transport and mission aircraft.',
      'One plan shared by engineering, operations, finance, procurement, customers and suppliers, from RFI and RFP to delivery.'
    ],
    tags: ['MS Project', 'BigPicture', 'Risk and budget', 'Business cases', 'RFI, RFP and PTS']
  },
  {
    id: 'power', discipline: 'systems', side: 'Power', start: '2023-05', end: '2024-04', employer: 'Airbus Defence and Space', group: 'airbus', place: 'Getafe, Spain',
    title: 'Eurodrone Powerplant Systems Engineer', scope: 'Verification, validation and testing',
    line: 'Everything around the two turboprops of the Eurodrone, and the proof that it does what was asked.',
    points: [
      'Requirements and interfaces between engine, nacelle, propeller, control, electrical and avionics systems, in DOORS and CAMEO.',
      'Verification logic, means of compliance and evidence for the SRR, PDR and CDR reviews.',
      'Work packages with suppliers for bird strike, icing and the engine integration test bench.',
      'ARP4754A and ISO 15288 in practice, with exposure to DO-160 and CS-23.'
    ],
    tags: ['DOORS', 'CAMEO', 'V&V', 'Means of compliance', 'ARP4754A']
  },
  {
    id: 'data', discipline: 'data', side: 'Data', start: '2022-10', end: '2023-05', employer: 'Airbus Defence and Space', group: 'airbus', place: 'Getafe, Spain',
    title: 'BI, SAP BW and HANA Technical Expert', scope: 'Procurement and supply chain',
    line: 'An aircraft is also a list of parts, suppliers and dates. I turned that list into something people could read and act on.',
    points: [
      'SAP BW and HANA models, transformations and process chains for procurement and supply chain.',
      'Dashboards and KPIs in SAP Analytics Cloud and Analysis for Office.',
      'Business questions turned into data models, and recurring reports into automatic ones.'
    ],
    tags: ['SAP BW', 'SAP HANA', 'Analytics Cloud', 'KPI design']
  },
  {
    id: 'deloitte', discipline: 'data', side: 'Consulting', start: '2022-05', end: '2022-10', employer: 'Deloitte', group: 'consulting', place: 'Madrid, Spain',
    title: 'Salesforce Analyst', scope: 'C1ST sales platform for Stellantis',
    line: 'Certified administrator and functional developer for an international car maker: user needs, processes and platform configuration, in Scrum.',
    points: [], tags: ['Salesforce', 'Scrum', 'JIRA', 'User requirements']
  },
  {
    id: 'ey', discipline: 'programme', side: 'Consulting', start: '2021-11', end: '2022-04', employer: 'EY', group: 'consulting', place: 'Madrid, Spain',
    title: 'Research and Development Consultant', scope: 'Defence, AI, manufacturing, energy and chemistry',
    line: 'Technical assessment of innovation projects in five industries, written up so that others could check it.',
    points: [], tags: ['Technical assessment', 'R&D projects', 'Client work']
  }
];

export const COMPANIES = [
  { id: 'airbus', name: 'Airbus Defence and Space' }, { id: 'deloitte', name: 'Deloitte' }, { id: 'ey', name: 'EY' }
];

// The three aircraft of the new role. Public facts only.
export const AIRCRAFT = [
  { id: 'tornado', name: 'Tornado', line: 'Swing-wing strike aircraft. It first flew in 1974 and Germany plans to keep it until about 2030.' },
  { id: 'eurodrone', name: 'Eurodrone', line: 'Twin-turboprop uncrewed aircraft for Germany, France, Italy and Spain. Final assembly is in Manching.' },
  { id: 'ravenstorm', name: 'Ravenstorm', line: 'Uncrewed combat aircraft unveiled by Airbus in Berlin in June 2026, made to fly next to crewed fighters.' }
];

export const STUDIES = [
  { id: 'pmp', discipline: 'programme', kind: 'cert', start: '2026', title: 'Project Management Professional (PMP)', org: 'Project Management Institute', logo: 'assets/credentials/pmi.png', years: '2026' },
  { id: 'msc', discipline: 'systems', kind: 'degree', start: '2023', end: '2025', title: 'MSc in Aerospace Engineering', org: 'Universidad Europea de Madrid', logo: 'assets/credentials/ue.png', years: '2023 to 2025' },
  { id: 'bsc', discipline: 'systems', kind: 'degree', start: '2017', end: '2021', title: 'BSc in Aerospace Engineering', org: 'Universidad Politécnica de Madrid', logo: 'assets/credentials/upm.svg', years: '2017 to 2021' },
  { id: 'sfadmin', discipline: 'data', kind: 'cert', start: '2022', title: 'Salesforce Administrator', org: 'Salesforce', logo: 'assets/credentials/salesforce.svg', years: '2022' }
];

// What I build at home. The numbers come from the projects themselves.
export const PROJECTS = [
  { name: 'Thermal Lab', text: 'My small PC ran hot, so I measured it, built a heat model, ranked the possible fixes and printed the best two: graphics card 3.1 °C cooler, processor 19 % better cooled, proved in seven sessions of 71 minutes. Python, MATLAB, OpenFOAM, OpenSCAD.' },
  { name: 'Training Lab', text: 'A web app that plans each session from every set I have logged since 2018. JavaScript, Cloudflare Workers, D1.' },
  { name: 'This CV in 3D', text: 'Four aircraft written as code, 2,484 parts, a one-minute film and a page that checks my profile against a job description. I directed AI agents to build it and answer for the result.', link: true }
];

// steps: how many of the six levels from A1 to C2.
export const LANGUAGES = [
  { name: 'Spanish', level: 'Native', steps: 6, code: 'es' }, { name: 'Galician', level: 'Native', steps: 6, code: 'gl' }, { name: 'English', level: 'C1', steps: 5, note: 'Cambridge', code: 'gb' },
  { name: 'French', level: 'B1', steps: 3, code: 'fr' }, { name: 'Portuguese', level: 'A2', steps: 2, code: 'pt' }, { name: 'German', level: 'Learning', steps: 0, code: 'de' }
];

// level: work = used on aircraft programmes or client projects, study = degree or
// certificate, lab = my own projects, next = starts with the role in `role`.
// `match` feeds the job check: words in English, German and Spanish. Long words
// also count inside a compound; `$` means whole word and `^` only at its start.
export const SKILLS = [
  { id: 'avionics', group: 'systems', name: 'Avionics systems', level: 'next', role: 'avionics', text: 'My work from February 2027 on Tornado, Eurodrone and Ravenstorm.', later: 'My work since February 2027 on Tornado, Eurodrone and Ravenstorm.', match: ['avionic', 'avionik', 'aviónic', 'mission system', 'missionssystem', 'missionsausr', 'flight management system', 'communication, navigation', 'cns$', 'navigation system', 'navigationssystem', 'mission computer', 'missionsrechner', 'cockpit system'] },
  { id: 'elecif', group: 'systems', name: 'Electrical and avionics interfaces', level: 'work', where: 'Eurodrone', text: 'Requirements and evidence across the electrical and avionics interfaces of the Eurodrone powerplant.', match: ['electrical interface', 'electrical system', 'elektrische system', 'elektrisches system', 'elektrischen system', 'sistemas eléctricos', 'interfaces eléctric', 'data bus', 'datenbus', 'wiring', 'harness', 'verkabelung', 'bordnetz', 'icd$'] },
  { id: 'interfaces', group: 'systems', name: 'Interface management', level: 'work', where: 'Eurodrone', text: 'Engine, nacelle, propeller, control, electrical and avionics teams working to the same interfaces.', match: ['interface', 'schnittstelle', 'interfaz', 'interfaces'] },
  { id: 'requirements', group: 'systems', name: 'Requirements engineering', level: 'work', where: 'Eurodrone', text: 'Definition, clarification and traceability of powerplant requirements in DOORS and CAMEO.', match: ['requirements engineering', 'requirements management', 'requirement analysis', 'requirements analysis', 'requirements definition', 'system requirement', 'technical requirement', 'define requirements', 'capture requirements', 'anforderungsmanagement', 'anforderungsanalyse', 'systemanforderung', 'anforderungen an', 'technische anforderung', 'gestión de requisitos', 'definición de requisitos', 'requisitos de sistema', 'requisitos técnicos', 'traceab', 'rückverfolgbar', 'trazabilidad', 'doors$', 'lastenheft', 'pflichtenheft', 'spezifikation', 'specification'] },
  { id: 'vv', group: 'systems', name: 'Verification and validation', level: 'work', where: 'Eurodrone', text: 'Verification logic for the propulsion system, from the requirement to the evidence that closes it.', match: ['verification', 'validation', 'v&v', 'verifikation', 'verifizierung', 'validierung', 'nachweisführung', 'verificación', 'validación', 'v-model', 'v-modell'] },
  { id: 'moc', group: 'systems', name: 'Means of compliance and test strategy', level: 'work', where: 'Eurodrone', text: 'What to test, analyse or inspect for nacelle, equipment, icing and bird strike requirements.', match: ['means of compliance', 'test strateg', 'teststrateg', 'test plan', 'testplan', 'compliance matrix', 'test procedure', 'testverfahren', 'testspezifikation', 'test specification', 'plan de ensayos', 'planes de prueba'] },
  { id: 'integration', group: 'systems', name: 'Aircraft system integration', level: 'work', where: 'Eurodrone', text: 'Six disciplines brought together in one powerplant, and that powerplant into the aircraft.', match: ['integration', 'integración', 'system design', 'systementwurf', 'systemdesign', 'system architect', 'systemarchitektur', 'arquitectura de sistemas'] },
  { id: 'bench', group: 'systems', name: 'Integration rigs and ground tests', level: 'work', where: 'Eurodrone', text: 'Work packages and preparation for the engine integration test bench and ground tests.', match: ['test bench', 'test rig', 'prüfstand', 'prüfständ', 'testbench', 'test facilit', 'laboratory', 'labor$', 'system test', 'systemtest', 'ground test', 'bodentest', 'bodenversuch', 'flight test', 'flugtest', 'flugversuch', 'flugerprobung', 'ensayos en', 'ensayos de', 'ensayos$', 'banco de prueba', 'testing$', 'troubleshoot', 'fehlersuche'] },
  { id: 'qualification', group: 'systems', name: 'Equipment qualification', level: 'work', where: 'Eurodrone', text: 'Qualification planning for equipment and benches, and support to supplier selection.', match: ['qualification test', 'equipment qualification', 'qualification of', 'qualification plan', 'gerätequalifikation', 'qualifikationstest', 'qualifizierung von', 'cualificación de equipos', 'environmental test', 'umwelttest', 'umweltprüf', 'emc$', 'emv$'] },
  { id: 'certification', group: 'systems', name: 'CS-23 and DO-160', level: 'work', where: 'Eurodrone', partial: true, text: 'Exposure to both through safety, fire, electrical, avionics and structural requirements.', match: ['do-160', 'do160', 'cs-23', 'cs-25', 'cs 23', 'airworthiness', 'lufttüchtig', 'type certification', 'aircraft certification', 'system certification', 'certification requirement', 'certification process', 'certification authorit', 'musterzulassung', 'zulassungs', 'luftfahrtzulassung', 'musterprüf', 'certificación de tipo', 'certificación de aeronaves', 'aeronavegabilidad', 'easa$', 'emar$', 'stanag'] },
  { id: 'arp', group: 'systems', name: 'ARP4754A and ISO 15288', level: 'work', where: 'Eurodrone', text: 'Used for requirements, reviews, V&V and evidence across the development life cycle.', match: ['arp4754', 'arp 4754', '15288', 'systems engineering', 'system engineering', 'systems engineer', 'system engineer', 'systemingenieur', 'systems-engineering', 'ingeniería de sistemas', 'ingeniero de sistemas', 'ingeniera de sistemas', 'development process', 'entwicklungsprozess', 'incose'] },
  { id: 'reviews', group: 'systems', name: 'SRR, PDR and CDR reviews', level: 'work', where: 'Eurodrone', text: 'Evidence prepared and reviewed to show technical maturity and close open actions.', match: ['design review', 'pdr$', 'cdr$', 'srr$', 'milestone review', 'quality gate', 'technical review', 'revisiones de diseño', 'revisión de diseño'] },
  { id: 'mbse', group: 'systems', name: 'Model-based systems engineering', level: 'work', where: 'Eurodrone', partial: true, text: 'CAMEO next to DOORS for the Eurodrone powerplant.', match: ['mbse$', 'model-based', 'model based', 'modellbasiert', 'cameo$', 'sysml$', 'magicdraw', 'capella', 'uml$'] },
  { id: 'propulsion', group: 'systems', name: 'Propulsion systems', level: 'work', where: 'Eurodrone', text: 'Nacelle, engine, control and monitoring, and what they do to the performance of the aircraft.', match: ['propulsion', 'powerplant', 'engine$', 'triebwerk', '^antrieb', 'propulsión', 'planta de potencia', 'turboprop', 'nacelle'] },
  { id: 'military', group: 'systems', name: 'Military aircraft programmes', level: 'work', where: 'A330 MRTT, Eurodrone', text: 'Tanker, uncrewed and research programmes inside Airbus Defence and Space since 2022.', match: ['military', 'militär', 'militar$', 'militares', 'defence', 'defense', 'verteidigung', 'wehrtechnik', 'defensa', 'combat aircraft', 'kampfflugzeug', 'unmanned', 'uncrewed', 'unbemannt', 'uav$', 'uas$', 'rpas$', 'drone$', 'drohne', 'bundeswehr', 'aerospace', 'luftfahrt', 'raumfahrt', 'aeronáutic', 'aeroespacial', 'aeronautic'] },
  { id: 'docs', group: 'systems', name: 'Technical documentation', level: 'work', where: 'Eurodrone', text: 'Requirement records, V&V files, test plans and review material that other teams could use.', match: ['technical document', 'technische dokumentation', 'technischer dokumentation', 'dokumentation', 'documentation', 'documentación', 'technical report', 'technical writing'] },
  { id: 'productreq', group: 'systems', name: 'Product requirements', level: 'work', where: 'Eurodrone, A330 MRTT', text: 'Operational needs, product policy, engineering limits and supplier inputs in one set.', match: ['product requirement', 'product owner', 'operational need', 'produktanforderung', 'user need', 'use case', 'requisitos de producto'] },

  { id: 'pmo', group: 'programme', name: 'Project management office', level: 'work', where: 'A330 MRTT', text: 'Planning, control, risks, reporting and follow-up for military aircraft programmes.', match: ['pmo$', 'project management', 'projektmanagement', 'programme management', 'program management', 'programmmanagement', 'projektleit', 'project manager', 'programme manager', 'program manager', 'project lead', 'gestión de proyectos', 'dirección de proyectos', 'jefe de proyecto', 'jefa de proyecto', 'pmp$', 'pmi$', 'prince2', 'ipma$'] },
  { id: 'planning', group: 'programme', name: 'Integrated planning', level: 'work', where: 'A330 MRTT', text: 'From campaign to execution in Microsoft Project and BigPicture: milestones, work packages and dependencies.', match: ['schedule', 'scheduling', 'project plan', 'programme plan', 'integrated plan', 'terminplan', 'projektplan', 'planificación', 'cronograma', 'milestone', 'meilenstein', 'work package', 'arbeitspaket', 'ms project', 'ms-project', 'microsoft project', 'primavera', 'bigpicture', 'critical path', 'hitos'] },
  { id: 'risk', group: 'programme', name: 'Risk management', level: 'work', where: 'A330 MRTT', text: 'Risks in R&D, testing and obsolescence found, rated, reduced and told in time.', match: ['risk$', 'risk management', 'risiko', 'riesgo', 'mitigation'] },
  { id: 'budget', group: 'programme', name: 'Budget and cost control', level: 'work', where: 'A330 MRTT', text: 'Budgets, cost control, forecasts and business cases tied to scope and resources.', match: ['budget', 'cost control', 'cost management', 'kostenkontrolle', 'kostenplan', 'kostenverfolg', 'control de costes', 'presupuest', 'financial', 'finanzplan', 'finanziell', 'business case', 'forecast', 'controlling$', 'earned value', 'evm$'] },
  { id: 'governance', group: 'programme', name: 'Programme governance', level: 'work', where: 'A330 MRTT', text: 'Milestones, decision forums, reporting cycles and clear responsibilities.', match: ['governance', 'steering committee', 'lenkungsausschuss', 'lenkungskreis', 'gobernanza', 'escalation', 'eskalation'] },
  { id: 'reporting', group: 'programme', name: 'Executive reporting', level: 'work', where: 'A330 MRTT', text: 'Status, plans, risks and decisions on one page for senior management.', match: ['management report', 'status report', 'progress report', 'project report', 'executive report', 'regular report', 'reporting of', 'kpi report', 'berichterstattung', 'berichtswesen', 'statusbericht', 'senior management', 'top management', 'geschäftsführung', 'informes de', 'reporte a dirección', 'present to', 'präsentation', 'presentaciones'] },
  { id: 'stakeholders', group: 'programme', name: 'Stakeholder management', level: 'work', where: 'A330 MRTT', text: 'Customers, suppliers, engineering, finance, procurement and management around shared decisions.', match: ['stakeholder', 'customer', 'kunden', 'kundenkontakt', 'clientes', 'cliente$', 'negotiat', 'verhandlungsgeschick', 'negociación', 'communication skills', 'kommunikationsfähig', 'kommunikationsstark', 'kommunikationsstärke', 'habilidades de comunicación', 'comunicación'] },
  { id: 'suppliers', group: 'programme', name: 'Supplier coordination', level: 'work', where: 'Eurodrone, A330 MRTT', text: 'Work packages and follow-up with test facilities and equipment suppliers.', match: ['supplier', 'lieferant', 'proveedor', 'subcontract', 'unterauftrag', 'procurement', 'einkauf', 'beschaffung', 'supply chain', 'lieferkette', 'cadena de suministro'] },
  { id: 'bids', group: 'programme', name: 'Bids and contracts', level: 'work', where: 'A330 MRTT', text: 'RFI, RFP and PTS analysis, bid preparation and technical inputs to contracts.', match: ['bid management', 'bid phase', 'bids$', 'proposal', 'angebotserstellung', 'angebotsphase', 'angebotsprozess', 'rfp$', 'rfi$', 'rfq$', 'tender', 'ausschreibung', 'licitaci', 'elaboración de ofertas', 'contract manag', 'contractual', 'vertragsmanag', 'business development'] },
  { id: 'roadmap', group: 'programme', name: 'Product roadmaps and life cycle', level: 'work', where: 'A330 MRTT', text: 'Integrated Product Roadmap delegate for tanker, transport and mission aircraft, from product policy to obsolescence.', match: ['roadmap', 'product strateg', 'produktstrateg', 'life cycle', 'lifecycle', 'life-cycle', 'lebenszyklus', 'ciclo de vida', 'obsolescence', 'obsoleszenz', 'obsolescencia', 'in-service', 'product management', 'produktmanagement'] },
  { id: 'workforce', group: 'programme', name: 'Workload planning', level: 'work', where: 'A330 MRTT', text: 'Demand against capacity, to decide who works on what.', match: ['resource planning', 'ressourcenplanung', 'workload plan', 'capacity planning', 'kapazitätsplanung', 'workforce plan', 'planificación de recursos'] },
  { id: 'agile', group: 'programme', name: 'Agile and waterfall', level: 'work', where: 'Deloitte, Airbus', text: 'Scrum and JIRA in consulting, gates and maturity reviews in aircraft programmes.', match: ['agile', 'agil$', 'agilen', 'ágil', 'scrum', 'kanban', 'jira$', 'confluence', 'sprint$', 'waterfall', 'wasserfall'] },
  { id: 'crossteam', group: 'programme', name: 'Leading across teams', level: 'work', where: 'Every role', text: 'Getting disciplines that do not report to me to move in the same direction.', match: ['cross-functional', 'cross functional', 'interdisziplinär', 'multidisciplin', 'interdisciplin', 'teamwork', 'team player', 'teamfähig', 'teamplayer', 'trabajo en equipo', 'leadership', '^führungs', 'fachliche führung', 'liderazgo', 'coordinate', 'coordination', 'koordination', 'koordinier', 'coordinación', 'coordinar', 'matrix organi', 'matrixorganis', 'international team', 'internationales team', 'internationalen team', 'equipos internacionales', 'intercultural', 'interkulturell'] },

  { id: 'sap', group: 'data', name: 'SAP BW and HANA', level: 'work', where: 'Airbus procurement', text: 'Transformations, ADSOs, DTPs, process chains and queries for procurement and supply chain.', match: ['sap$', 'hana$', 'data warehouse', 'datenbank', 'database', 'sql$', 'etl$', 'data model', 'datenmodell', 'modelado de datos'] },
  { id: 'dashboards', group: 'data', name: 'Dashboards and KPIs', level: 'work', where: 'Airbus procurement', text: 'SAP Analytics Cloud, Analysis for Office, Tableau and Qlik Sense for people who decide.', match: ['dashboard', 'data visuali', 'power bi', 'tableau', 'qlik', 'kpi$', 'kennzahl', 'business intelligence', 'indicadores', 'data analy', 'datenanaly', 'análisis de datos'] },
  { id: 'analysis', group: 'data', name: 'Business analysis', level: 'work', where: 'Deloitte, Airbus', text: 'From what a user says to a functional requirement, a configuration or a data model.', match: ['business analy', 'process analy', 'prozessanaly', 'análisis de negocio', 'process improvement', 'prozessverbesserung', 'prozessoptimierung', 'mejora de procesos', 'analytical', 'analytisch', 'analític', 'problem-solving', 'problem solving', 'lösungsorientiert'] },
  { id: 'automation', group: 'data', name: 'Automation and scripting', level: 'work', where: 'Airbus, own projects', text: 'VBA, Google Apps Script and SAP process chains at work. Python at home.', match: ['automation of', 'test automation', 'automatisierung', 'automatización', 'process automation', 'scripting', 'skriptsprache', 'vba$', 'macro$', 'excel$', 'ms office', 'ms-office', 'microsoft office', 'google workspace'] },
  { id: 'python', group: 'data', name: 'Python', level: 'study', where: 'BSc, MSc and Thermal Lab', text: 'Used in the BSc and the MSc, thesis work included. Today it runs my test data analysis.', match: ['python', 'programming', 'programmier', 'programación', 'numpy', 'pandas'] },
  { id: 'matlab', group: 'data', name: 'MATLAB and Simulink', level: 'study', where: 'BSc, MSc', text: 'Flight dynamics, control and simulation in both degrees, and heat models in my lab.', match: ['matlab', 'simulink', 'simulation', 'simulación', 'modelling', 'modeling', 'modellierung', 'control system', 'control engineering', 'regelungstechnik'] },
  { id: 'salesforce', group: 'data', name: 'Salesforce', level: 'work', where: 'Deloitte', text: 'Certified administrator and functional developer on the C1ST platform.', match: ['salesforce', 'crm$'] },
  { id: 'cfd', group: 'data', name: 'CFD and thermal modelling', level: 'lab', where: 'Thermal Lab', text: 'OpenFOAM, ParaView and RC networks. The CFD missed the tests it had never seen by 1.5 °C.', match: ['cfd$', 'openfoam', 'thermal', 'thermisch', 'térmic', 'fluid dynamic', 'fluid mechanic', 'strömungs', 'heat transfer', 'wärme', 'aerodynam', 'paraview'] },
  { id: 'instrumentation', group: 'data', name: 'Instrumentation and A/B testing', level: 'lab', where: 'Thermal Lab', text: 'Sensors, test protocol and before and after campaigns: seven sessions of 71 minutes.', match: ['instrumentation', 'messtechnik', 'measurement', 'messungen', 'messdaten', 'data acquisition', 'datenerfassung', 'telemetry', 'telemetrie', 'design of experiment', 'instrumentación', 'mediciones'] },
  { id: 'cad', group: 'data', name: 'CAD and 3D printing', level: 'lab', where: 'Thermal Lab', text: 'Ducts designed in OpenSCAD, printed, tested and improved.', match: ['cad$', '3d print', '3d-druck', 'additive', 'impresión 3d', 'openscad'] },
  { id: 'web', group: 'data', name: 'Web and cloud software', level: 'lab', where: 'Mission Control, Training Lab', text: 'JavaScript apps with Cloudflare Workers, D1 and automatic tests on GitHub Actions.', match: ['javascript', 'web develop', 'cloud', 'api$', 'apis$', 'software develop', 'softwareentwicklung', 'desarrollo de software', 'git$', 'github', 'ci/cd', 'devops', 'full stack', 'frontend', 'backend'] },
  { id: 'ai', group: 'data', name: 'Engineering with AI', level: 'lab', where: 'This site, Mission Control', text: 'I direct AI agents to design, write and test software, this site included. I review it and answer for it.', match: ['artificial intelligence', 'künstliche intelligenz', 'künstlicher intelligenz', 'inteligencia artificial', 'machine learning', 'maschinelles lernen', 'ai$', 'ki$', 'llm$', 'generative', 'data science'] }
];

// The three disciplines. Each has one colour through the whole page: the plan, the career, the
// skills and the certificates. `name` is the title of its list of skills.
export const GROUPS = [
  { id: 'systems', name: 'Systems and avionics', title: 'Systems engineering', line: 'Requirements, interfaces, verification, testing and qualification of aircraft systems, up to the evidence that closes each review.',
    where: 'Eurodrone powerplant, and from February 2027 the avionics team in Manching', later: 'The avionics team in Manching, and before it the Eurodrone powerplant' },
  { id: 'programme', name: 'Programme and people', title: 'Programme management', line: 'Planning, risks, budgets, suppliers and stakeholders across military aircraft programmes and strategic R&D.',
    where: 'A330 MRTT programme office, and R&D projects at EY' },
  { id: 'data', name: 'Data, software and lab', title: 'Data and automation', line: 'SAP BW and HANA, dashboards and Python, so that a decision starts from the numbers and not from an opinion.',
    where: 'Airbus procurement, Salesforce at Deloitte, and my own lab' }
];

export const LEVELS = {
  work: { name: 'Used at work', help: 'on aircraft programmes or client projects' },
  study: { name: 'Studied', help: 'in a degree or certificate' },
  lab: { name: 'Own projects', help: 'built and tested in my own time' },
  next: { name: 'From February 2027', help: 'with the new role' }
};

// ---------- dates ----------
const parts = (date, opt) => Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', ...opt }).formatToParts(date).map(p => [p.type, p.value]));
export const dayOf = date => { const p = parts(date); return `${p.year}-${p.month}-${p.day}`; };
export const monthOf = date => dayOf(date).slice(0, 7);
export const months = (a, b) => { const [y, m] = a.split('-').map(Number), [v, n] = b.split('-').map(Number); return Math.max(0, (v - y) * 12 + n - m + 1); };
export const daysUntil = (month, date) => Math.round((Date.parse(`${month}-01T00:00:00Z`) - Date.parse(`${dayOf(date)}T00:00:00Z`)) / 864e5);

// Durations as people say them. From a year on, whole years rounded to the nearest one (33 months
// are "3 years"); under a year, the months. The exact dates always stand next to them.
const UNIT = { en: [['year', 'years'], ['month', 'months']], de: [['Jahr', 'Jahre'], ['Monat', 'Monate']], es: [['año', 'años'], ['mes', 'meses']] };
export const span = (n, lang = 'en') => { const many = n >= 12, k = many ? Math.round(n / 12) : n; return `${k} ${UNIT[lang][many ? 0 : 1][k === 1 ? 0 : 1]}`; };
// The same inside a sentence: "more than 5 years", "almost 6 years".
const NEAR = { en: ['more than', 'almost'], de: ['über', 'fast'], es: ['más de', 'casi'] };
export const about = (n, lang = 'en', unit = true) => { const y = Math.floor(n / 12), m = n % 12, up = m > 6; if (!y && !up) return span(n, lang); const k = y + (up ? 1 : 0), w = m ? `${NEAR[lang][up ? 1 : 0]} ` : ''; return `${w}${k}${unit ? ` ${UNIT[lang][0][k === 1 ? 0 : 1]}` : ''}`; };
export const monthName = (m, style = 'long') => new Intl.DateTimeFormat('en-GB', { month: style, year: 'numeric', timeZone: 'UTC' }).format(new Date(`${m}-15T12:00:00Z`));

export const phase = (role, date) => { const m = monthOf(date); return role.start > m ? 'next' : role.end && role.end < m ? 'past' : 'now'; };

// Everything that changes with the calendar, worked out for one day.
export function career(date = new Date()) {
  const m = monthOf(date), started = ROLES.filter(r => r.start <= m), airbus = ROLES.filter(r => r.group === 'airbus');
  // In a hand-over month (April 2024, May 2023) the newer role is the current one.
  const now = started.filter(r => phase(r, date) === 'now').sort((a, b) => b.start.localeCompare(a.start))[0] || null;
  const next = ROLES.filter(r => r.start > m).sort((a, b) => a.start.localeCompare(b.start))[0] || null;
  const first = ROLES.map(r => r.start).sort()[0], joined = airbus.map(r => r.start).sort()[0];
  return { month: m, now, next, days: next ? daysUntil(next.start, date) : 0, total: months(first, m), airbus: months(joined, m), joined, first };
}

export function dates(role, date = new Date()) {
  const p = phase(role, date), m = monthOf(date), from = monthName(role.start);
  if (p === 'next') return { phase: p, range: `From ${from}`, length: `Starts in ${daysUntil(role.start, date)} ${daysUntil(role.start, date) === 1 ? 'day' : 'days'}` };
  if (p === 'past') return { phase: p, range: `${from} to ${monthName(role.end)}`, length: span(months(role.start, role.end)) };
  return { phase: p, range: `${from} to today`, length: span(months(role.start, m)), until: role.end ? `Until ${monthName(role.end)}` : '' };
}

// How long in each company, for the strip of logos.
export const inCompany = (id, date = new Date()) => {
  const rs = ROLES.filter(r => r.id === id || r.group === id), a = rs.map(r => r.start).sort()[0], ends = rs.map(r => r.end), b = ends.includes(null) || ends.some(e => e >= monthOf(date)) ? monthOf(date) : ends.sort().at(-1);
  return about(months(a, b));
};

export const skillLevel = (s, date) => { const r = s.level === 'next' && ROLES.find(q => q.id === s.role); return r && phase(r, date) !== 'next' ? 'work' : s.level; };
export const skillText = (s, date) => (s.later && skillLevel(s, date) !== 'next' ? s.later : s.text);

// ---------- texts that change with the calendar ----------
const LIST = { en: 'Spanish, Galician, English, French and Portuguese; learning German', de: 'Spanisch, Galicisch, Englisch, Französisch und Portugiesisch; lernt Deutsch', es: 'Español, gallego, inglés, francés y portugués; aprendiendo alemán' };
const cap = t => t[0].toUpperCase() + t.slice(1);
export function texts(date = new Date()) {
  const c = career(date), moved = c.now?.id === 'avionics';
  return {
    headline: moved
      ? 'Avionics systems engineer at Airbus Defence and Space. Before the avionics I worked on the data, the engines and the programme.'
      : 'Aerospace systems engineer at Airbus Defence and Space. I have worked on the data, the engines and the programme. Next, the avionics.',
    jobTitle: moved ? 'Avionics Systems Engineer' : 'Aerospace Systems Engineer',
    en: moved
      ? `Avionics systems engineer for Tornado, Eurodrone and Ravenstorm at Airbus Defence and Space in Manching, Germany. ${cap(about(c.total))} of experience, ${about(c.airbus, 'en', false)} of them at Airbus. Earlier roles: project management office for the A330 MRTT and strategic R&D programmes, Eurodrone powerplant systems engineer (requirements, V&V and test) and SAP BW and HANA expert for procurement. PMP certified. MSc and BSc in Aerospace Engineering. ${LIST.en}.`
      : `Aerospace systems engineer with ${about(c.total)} of experience, ${about(c.airbus, 'en', false)} of them at Airbus Defence and Space. Now in the project management office of the A330 MRTT and strategic R&D programmes in Getafe. Earlier roles: Eurodrone powerplant systems engineer (requirements, V&V and test) and SAP BW and HANA expert for procurement. From 1 February 2027, avionics systems engineer for Tornado, Eurodrone and Ravenstorm in Manching, Germany. PMP certified. MSc and BSc in Aerospace Engineering. ${LIST.en}.`,
    de: moved
      ? `Avionik-Systemingenieur für Tornado, Eurodrone und Ravenstorm bei Airbus Defence and Space in Manching. ${cap(about(c.total, 'de'))} Berufserfahrung, davon ${about(c.airbus, 'de', false)} bei Airbus. Frühere Stationen: Project Management Office für den A330 MRTT und strategische F&E-Programme, Systemingenieur für den Antrieb der Eurodrone (Anforderungen, V&V und Test) und SAP-BW/HANA-Experte im Einkauf. PMP-zertifiziert. M.Sc. und B.Sc. in Luft- und Raumfahrttechnik. ${LIST.de}.`
      : `Systemingenieur für Luft- und Raumfahrt mit ${about(c.total, 'de').replace(/Jahre$/, 'Jahren')} Berufserfahrung, davon ${about(c.airbus, 'de', false)} bei Airbus Defence and Space. Derzeit im Project Management Office für den A330 MRTT und strategische F&E-Programme in Getafe. Frühere Stationen: Systemingenieur für den Antrieb der Eurodrone (Anforderungen, V&V und Test) und SAP-BW/HANA-Experte im Einkauf. Ab dem 1. Februar 2027 Avionik-Systemingenieur für Tornado, Eurodrone und Ravenstorm in Manching. PMP-zertifiziert. M.Sc. und B.Sc. in Luft- und Raumfahrttechnik. ${LIST.de}.`,
    es: moved
      ? `Ingeniero de sistemas de aviónica para Tornado, Eurodrone y Ravenstorm en Airbus Defence and Space, en Manching (Alemania). ${cap(about(c.total, 'es'))} de experiencia, ${about(c.airbus, 'es', false)} en Airbus. Antes: oficina de gestión de proyectos (PMO) del A330 MRTT y de programas estratégicos de I+D, ingeniero de sistemas de la planta de potencia del Eurodrone (requisitos, V&V y ensayos) y experto en SAP BW y HANA para compras. Certificado PMP. Máster y grado en Ingeniería Aeroespacial. ${LIST.es}.`
      : `Ingeniero de sistemas aeroespaciales con ${about(c.total, 'es')} de experiencia, ${about(c.airbus, 'es', false)} en Airbus Defence and Space. Ahora en la oficina de gestión de proyectos (PMO) del A330 MRTT y de programas estratégicos de I+D, en Getafe. Antes: ingeniero de sistemas de la planta de potencia del Eurodrone (requisitos, V&V y ensayos) y experto en SAP BW y HANA para compras. Desde el 1 de febrero de 2027, ingeniero de sistemas de aviónica para Tornado, Eurodrone y Ravenstorm en Manching (Alemania). Certificado PMP. Máster y grado en Ingeniería Aeroespacial. ${LIST.es}.`
  };
}

// The printed CV has no durations, so a saved PDF does not go out of date.
export function print(date = new Date()) {
  const moved = phase(ROLES[0], date) !== 'next';
  return {
    title: moved ? 'Avionics systems engineer, Airbus Defence and Space' : 'Aerospace systems engineer, Airbus Defence and Space',
    profile: moved
      ? 'Avionics systems engineer for Tornado, Eurodrone and Ravenstorm in Manching, Germany. At Airbus since 2022, always on another side of the aircraft: procurement data, the Eurodrone powerplant, the programme office of the A330 MRTT and now the avionics. I know how a requirement becomes evidence, and what it does to the plan, the budget and the risks.'
      : 'At Airbus since 2022, always on another side of the aircraft: procurement data, the Eurodrone powerplant and the programme office of the A330 MRTT. From February 2027 I work on avionics systems for Tornado, Eurodrone and Ravenstorm in Manching, Germany. I know how a requirement becomes evidence, and what it does to the plan, the budget and the risks.',
    range: r => (r.end ? `${monthName(r.start)} to ${monthName(r.end)}` : `${phase(r, date) === 'next' ? 'From' : 'Since'} ${monthName(r.start)}`),
    skill: s => (skillLevel(s, date) === 'next' ? `${s.name} (from ${monthName(ROLES.find(r => r.id === s.role).start)})` : s.name)
  };
}
