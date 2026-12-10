export const MAHARASHTRA_CENTER = [19.7515, 75.7139];

export const MAHARASHTRA_CITIES = [
  { id: 'ALL', name: 'All Maharashtra', lat: 19.7515, lng: 75.7139, zoom: 7 },
  { id: 'Pune', name: 'Pune', lat: 18.5204, lng: 73.8567, zoom: 12 },
  { id: 'Mumbai', name: 'Mumbai', lat: 19.0760, lng: 72.8777, zoom: 12 },
  { id: 'Nagpur', name: 'Nagpur', lat: 21.1458, lng: 79.0882, zoom: 12 },
  { id: 'Nashik', name: 'Nashik', lat: 19.9975, lng: 73.7898, zoom: 12 },
  { id: 'Chhatrapati Sambhajinagar', name: 'Ch. Sambhajinagar', lat: 19.8762, lng: 75.3433, zoom: 12 },
  { id: 'Thane', name: 'Thane', lat: 19.2183, lng: 72.9781, zoom: 12 },
  { id: 'Dhule', name: 'Dhule', lat: 20.9042, lng: 74.7749, zoom: 13 },
  { id: 'Jalgaon', name: 'Jalgaon', lat: 21.0077, lng: 75.5626, zoom: 13 },
  { id: 'Kolhapur', name: 'Kolhapur', lat: 16.7050, lng: 74.2433, zoom: 13 },
  { id: 'Solapur', name: 'Solapur', lat: 17.6599, lng: 75.9064, zoom: 13 },
  { id: 'Satara', name: 'Satara', lat: 17.6805, lng: 74.0183, zoom: 13 },
  { id: 'Amravati', name: 'Amravati', lat: 20.9320, lng: 77.7523, zoom: 13 },
  { id: 'Nanded', name: 'Nanded', lat: 19.1383, lng: 77.3210, zoom: 13 }
];

export const MAHARASHTRA_CITY_DIRECTORY = {
  Pune: {
    majorRoutes: [
      'Shivajinagar ➔ Deccan ➔ Kothrud ➔ Swargate',
      'Hinjewadi ➔ Wakad ➔ Baner ➔ Aundh',
      'Hadapsar ➔ Magarpatta ➔ Koregaon Park ➔ Viman Nagar',
      'Katraj ➔ Bibwewadi ➔ Camp ➔ Pune Station',
      'Pimpri-Chinchwad ➔ Nigdi ➔ Akurdi ➔ Bhosari'
    ],
    commonAreas: [
      'Shivajinagar', 'Deccan', 'Kothrud', 'Swargate', 'Baner',
      'Wakad', 'Hinjewadi', 'Viman Nagar', 'Hadapsar', 'Camp', 'Katraj', 'Pimpri-Chinchwad'
    ]
  },
  Mumbai: {
    majorRoutes: [
      'Dadar ➔ Bandra ➔ Andheri ➔ Borivali (WEH)',
      'CST ➔ Byculla ➔ Dadar ➔ Sion ➔ Ghatkopar (EEH)',
      'Colaba ➔ Marine Lines ➔ Worli ➔ Bandra (Coastal)',
      'Mulund ➔ Bhandup ➔ Powai ➔ Kurla',
      'Vashi ➔ Nerul ➔ Seawoods ➔ Panvel (Harbour Link)'
    ],
    commonAreas: [
      'Dadar', 'Bandra', 'Andheri', 'Borivali', 'Goregaon',
      'CST', 'Sion', 'Ghatkopar', 'Powai', 'Kurla', 'Worli', 'Navi Mumbai'
    ]
  },
  Nagpur: {
    majorRoutes: [
      'Sitabuldi ➔ Dharampeth ➔ Ajni ➔ Wardha Rd',
      'Sitabuldi ➔ Sadar ➔ Mankapur ➔ Koradi Rd',
      'CA Road ➔ Mahal ➔ Itwari ➔ Kamptee Rd',
      'Hingna T-Point ➔ Trimurti Nagar ➔ Laxmi Nagar ➔ MIHAN'
    ],
    commonAreas: [
      'Sitabuldi', 'Dharampeth', 'Sadar', 'Ajni', 'Wardha Rd',
      'MIHAN', 'Mahal', 'Itwari', 'Trimurti Nagar', 'Hingna', 'Manish Nagar'
    ]
  },
  Nashik: {
    majorRoutes: [
      'CBS ➔ College Rd ➔ Gangapur Rd ➔ Panchavati',
      'Dwarka ➔ Nashik Rd ➔ Jail Rd ➔ Upnagar',
      'Mumbai Naka ➔ Indira Nagar ➔ Pathardi Phata ➔ Ambad',
      'Satpur MIDC ➔ Gangapur Naka ➔ Sharanpur Rd'
    ],
    commonAreas: [
      'CBS', 'College Road', 'Gangapur Rd', 'Panchavati', 'Dwarka',
      'Nashik Road', 'Indira Nagar', 'Ambad', 'Satpur', 'Cidco'
    ]
  },
  'Chhatrapati Sambhajinagar': {
    majorRoutes: [
      'Kranti Chowk ➔ Jalna Rd ➔ Cidco ➔ Seven Hills',
      'Station Rd ➔ Osmanpura ➔ Peer Bazar ➔ Beed Bypass',
      'Waluj MIDC ➔ Padegaon ➔ Mill Corner ➔ City Chowk',
      'Harsul ➔ Hudco ➔ TV Centre ➔ Connaught Place'
    ],
    commonAreas: [
      'Kranti Chowk', 'Jalna Road', 'Cidco', 'Osmanpura', 'Seven Hills',
      'Station Rd', 'Beed Bypass', 'Waluj', 'Hudco', 'Harsul'
    ]
  },
  Thane: {
    majorRoutes: [
      'Thane Station ➔ Teen Hath Naka ➔ Majiwada ➔ Ghodbunder Rd',
      'Kalwa ➔ Mumbra ➔ Dombivli ➔ Kalyan',
      'Vartak Nagar ➔ Hiranandani Estate ➔ Kasarvadavali',
      'Kopri ➔ Naupada ➔ Panchpakhadi ➔ Viviana Hub'
    ],
    commonAreas: [
      'Thane West', 'Ghodbunder Rd', 'Majiwada', 'Naupada',
      'Hiranandani Estate', 'Vartak Nagar', 'Kalwa', 'Dombivli', 'Kalyan'
    ]
  },
  Dhule: {
    majorRoutes: [
      'Agra Rd ➔ Deopur ➔ Sakri Rd ➔ Station Rd',
      'Datta Mandir ➔ Parola Rd ➔ Malegaon Rd ➔ Avdhan MIDC',
      'Walwadi ➔ Jai Hind Colony ➔ Gondur Rd Corridor'
    ],
    commonAreas: [
      'Agra Road', 'Deopur', 'Sakri Rd', 'Station Rd',
      'Datta Mandir', 'Parola Rd', 'Walwadi', 'Avdhan MIDC'
    ]
  },
  Jalgaon: {
    majorRoutes: [
      'Akashwani Chowk ➔ Ajanta Chaufuli ➔ MIDC',
      'Station Rd ➔ Polan Peth ➔ Ring Rd ➔ Mehrun',
      'Ganesh Colony ➔ Shirsoli Rd ➔ Pimprala'
    ],
    commonAreas: [
      'Akashwani Chowk', 'Ajanta Chaufuli', 'MIDC Jalgaon',
      'Polan Peth', 'Mehrun', 'Ganesh Colony', 'Station Rd'
    ]
  },
  Kolhapur: {
    majorRoutes: [
      'CBS ➔ Rajarampuri ➔ Shivaji University ➔ Ujlaiwadi',
      'Mahalaxmi Temple ➔ Bindu Chowk ➔ Rankala ➔ Kalamba',
      'Tarabai Park ➔ Kawala Naka ➔ Shiroli MIDC'
    ],
    commonAreas: [
      'Rajarampuri', 'CBS', 'Tarabai Park', 'Rankala',
      'Kawala Naka', 'Shivaji University', 'Kalamba', 'Shiroli'
    ]
  },
  Solapur: {
    majorRoutes: [
      'Saat Rasta ➔ Railway Lines ➔ Hotgi Rd ➔ MIDC',
      'Siddheshwar Peth ➔ Navi Peth ➔ Vijapur Rd ➔ Jule Solapur',
      'Akkalkot Rd ➔ Ashok Chowk ➔ Bale'
    ],
    commonAreas: [
      'Saat Rasta', 'Jule Solapur', 'Hotgi Rd', 'Vijapur Rd',
      'Siddheshwar Peth', 'Navi Peth', 'Railway Lines', 'Akkalkot Rd'
    ]
  },
  Satara: {
    majorRoutes: [
      'Powai Naka ➔ Rajwada ➔ Sadar Bazar ➔ Godoli',
      'Bombay Restaurant Chowk ➔ NH-48 ➔ MIDC Satara',
      'Shahupuri ➔ Ajinkyatara Base ➔ Karanje'
    ],
    commonAreas: [
      'Powai Naka', 'Rajwada', 'Sadar Bazar', 'Shahupuri',
      'Godoli', 'Karanje', 'Satara MIDC'
    ]
  },
  Amravati: {
    majorRoutes: [
      'Rajkamal Chowk ➔ Irwin Square ➔ Camp ➔ Badnera Rd',
      'Gadge Nagar ➔ Shegaon Naka ➔ Kathora Naka',
      'Jaistambh Chowk ➔ Rukmini Nagar ➔ Dastur Nagar'
    ],
    commonAreas: [
      'Rajkamal Chowk', 'Camp Amravati', 'Gadge Nagar', 'Badnera',
      'Irwin Square', 'Rukmini Nagar', 'Kathora Naka'
    ]
  },
  Nanded: {
    majorRoutes: [
      'Vazirabad ➔ Shivaji Nagar ➔ CIDCO ➔ Workshop Corner',
      'Gurudwara Sachkhand ➔ Hingoli Gate ➔ Mondha Rd',
      'Waghala ➔ Taroda Naka ➔ Nanded Airport Link'
    ],
    commonAreas: [
      'Vazirabad', 'Shivaji Nagar', 'CIDCO Nanded', 'Taroda Naka',
      'Waghala', 'Hingoli Gate', 'Mondha Rd'
    ]
  }
};

export const MAHARASHTRA_ROUTE_OPTIONS = [
  'Pune: Shivajinagar ➔ Deccan ➔ Kothrud ➔ Swargate',
  'Pune: Hinjewadi ➔ Wakad ➔ Baner ➔ Aundh',
  'Mumbai: Bandra ➔ Andheri ➔ Goregaon ➔ Borivali (WEH)',
  'Mumbai: CST ➔ Dadar ➔ Sion ➔ Ghatkopar (EEH)',
  'Nagpur: Sitabuldi ➔ Dharampeth ➔ Wardha Rd ➔ MIHAN',
  'Nashik: CBS ➔ College Rd ➔ Gangapur Rd ➔ Panchavati',
  'Ch. Sambhajinagar: Kranti Chowk ➔ Jalna Rd ➔ Cidco',
  'Dhule: Agra Rd ➔ Deopur ➔ Sakri Rd Corridor',
  'Jalgaon: Akashwani Chowk ➔ Ajanta Chaufuli ➔ MIDC',
  'Custom Maharashtra City / Area Route'
];

export const MAHARASHTRA_DEFAULT_CORRIDORS = [
  {
    id: 'corridor-mh-pune-1',
    city: 'Pune',
    name: 'Shivajinagar ➔ Deccan ➔ Kothrud ➔ Swargate',
    shortName: 'Pune Central-West Artery',
    lengthKm: 12.6,
    trafficLevel: 'LOW',
    trafficStatusText: 'Optimal Flow • Pune Green Transit Corridor',
    typicalDelayMins: 5,
    keyWaypoints: ['Shivajinagar', 'Deccan Gymkhana', 'Kothrud Stand', 'Swargate'],
    recommendedTransport: 'Two-Wheeler (Agile Insulated Crate)',
    transportReason: 'Navigates JM Road & Laxmi Road junctions rapidly during peak hours.',
    bypassRouteName: 'Sinhagad Rd Canal Link Bypass',
    assignedVolunteerNames: [],
    hotspotInfo: 'Nal Stop & Swargate signal queues during evening hours.',
    searchKeywords: ['pune', 'shivajinagar', 'deccan', 'kothrud', 'swargate', 'baner', 'hinjewadi', 'hadapsar']
  },
  {
    id: 'corridor-mh-mumbai-1',
    city: 'Mumbai',
    name: 'Dadar ➔ Bandra ➔ Andheri ➔ Borivali (WEH)',
    shortName: 'Mumbai Western Express Corridor',
    lengthKm: 24.5,
    trafficLevel: 'MODERATE',
    trafficStatusText: 'Moderate Peak • Western Express Volume',
    typicalDelayMins: 16,
    keyWaypoints: ['Dadar TT', 'Bandra Kalanagar', 'Andheri Flyover', 'Borivali'],
    recommendedTransport: 'Two-Wheeler or Utility Van',
    transportReason: 'Two-wheelers clear WEH bottlenecks; vans handle 150+ banquet meals.',
    bypassRouteName: 'SV Road / Coastal Link Road Bypass',
    assignedVolunteerNames: [],
    hotspotInfo: 'Kalanagar & Andheri JVLR merge bottlenecks.',
    searchKeywords: ['mumbai', 'dadar', 'bandra', 'andheri', 'borivali', 'cst', 'thane', 'navi mumbai']
  },
  {
    id: 'corridor-mh-nagpur-1',
    city: 'Nagpur',
    name: 'Sitabuldi ➔ Dharampeth ➔ Ajni ➔ Wardha Rd',
    shortName: 'Nagpur Metro Central Corridor',
    lengthKm: 11.2,
    trafficLevel: 'LOW',
    trafficStatusText: 'Fast Clearance • Smooth Arterial Flow',
    typicalDelayMins: 4,
    keyWaypoints: ['Sitabuldi', 'Dharampeth', 'Ajni Square', 'Wardha Rd'],
    recommendedTransport: 'Two-Wheeler or Four-Wheeler',
    transportReason: 'Wide arterial roads allow rapid shelter redistribution.',
    bypassRouteName: 'Ring Road South Express Bypass',
    assignedVolunteerNames: [],
    hotspotInfo: 'Variety Square & Ajni Chowk evening peak.',
    searchKeywords: ['nagpur', 'sitabuldi', 'dharampeth', 'wardha', 'mihan', 'ajni']
  },
  {
    id: 'corridor-mh-nashik-1',
    city: 'Nashik',
    name: 'CBS ➔ College Rd ➔ Gangapur Rd ➔ Panchavati',
    shortName: 'Nashik Central & Godavari Corridor',
    lengthKm: 9.8,
    trafficLevel: 'LOW',
    trafficStatusText: 'Smooth Transit • Optimal Window',
    typicalDelayMins: 4,
    keyWaypoints: ['CBS Nashik', 'College Road', 'Gangapur Naka', 'Panchavati'],
    recommendedTransport: 'Two-Wheeler (Agile Insulated Crate)',
    transportReason: 'Ideal for College Rd & old city Panchavati shelter access.',
    bypassRouteName: 'Trimbak Link Road Bypass',
    assignedVolunteerNames: [],
    hotspotInfo: 'Dwarka Circle & CBS junction peak traffic.',
    searchKeywords: ['nashik', 'college road', 'gangapur', 'panchavati', 'dwarka', 'cidco']
  },
  {
    id: 'corridor-mh-sambhajinagar-1',
    city: 'Chhatrapati Sambhajinagar',
    name: 'Kranti Chowk ➔ Jalna Rd ➔ Cidco ➔ Waluj Link',
    shortName: 'Ch. Sambhajinagar Jalna Rd Artery',
    lengthKm: 13.4,
    trafficLevel: 'LOW',
    trafficStatusText: 'Optimal Flow • Green Corridor',
    typicalDelayMins: 5,
    keyWaypoints: ['Kranti Chowk', 'Mondha Naka', 'Cidco N-6', 'Seven Hills'],
    recommendedTransport: 'Two-Wheeler or Utility Van',
    transportReason: 'Fast east-west transit across catering zones and shelter homes.',
    bypassRouteName: 'Beed Bypass Road',
    assignedVolunteerNames: [],
    hotspotInfo: 'Kranti Chowk & Mondha Naka junctions.',
    searchKeywords: ['sambhajinagar', 'aurangabad', 'jalna', 'kranti chowk', 'cidco', 'waluj']
  },
  {
    id: 'corridor-mh-dhule-1',
    city: 'Dhule',
    name: 'Agra Rd ➔ Deopur ➔ Sakri Rd ➔ Shirpur Link',
    shortName: 'Dhule North-Maharashtra Corridor',
    lengthKm: 8.6,
    trafficLevel: 'LOW',
    trafficStatusText: 'Fast Clearance • Optimal Flow',
    typicalDelayMins: 3,
    keyWaypoints: ['Agra Road', 'Deopur Datta Mandir', 'Sakri Rd', 'Station Rd'],
    recommendedTransport: 'Two-Wheeler (Agile Insulated Crate)',
    transportReason: 'Quick turnaround across Deopur & central Dhule banquet halls.',
    bypassRouteName: 'NH-52 / Songir Bypass Link',
    assignedVolunteerNames: [],
    hotspotInfo: 'Agra Road Chowk evening market hours.',
    searchKeywords: ['dhule', 'deopur', 'agra road', 'sakri', 'jalgaon', 'shirpur']
  }
];
