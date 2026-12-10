export const INITIAL_DESTINATIONS = [];

export const INITIAL_VOLUNTEERS = [];

export const INITIAL_DONORS = [];

export const INITIAL_DONATIONS = [];

export const INITIAL_CORRIDORS = [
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
    bypassRouteName: 'Sinhagad Rd Canal Link Bypass',
    assignedVolunteerNames: []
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
    bypassRouteName: 'SV Road / Coastal Link Road Bypass',
    assignedVolunteerNames: []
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
    bypassRouteName: 'Ring Road South Express Bypass',
    assignedVolunteerNames: []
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
    bypassRouteName: 'Trimbak Link Road Bypass',
    assignedVolunteerNames: []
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
    bypassRouteName: 'Beed Bypass Road',
    assignedVolunteerNames: []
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
    bypassRouteName: 'NH-52 / Songir Bypass Link',
    assignedVolunteerNames: []
  }
];
