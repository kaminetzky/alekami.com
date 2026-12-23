// Hand written. Places you can see or fly between, routes that airlines really fly nonstop, and a very coarse outline of the land.

// name | code (only for the ones with flights) | lat | lon | time zone | size 0 to 3
const RAW = `
Honolulu|HNL|21.31|-157.86|Pacific/Honolulu|2
Papeete|PPT|-17.54|-149.57|Pacific/Tahiti|1
Auckland|AKL|-36.85|174.76|Pacific/Auckland|2
Nadi|NAN|-17.76|177.44|Pacific/Fiji|0
Sydney|SYD|-33.87|151.21|Australia/Sydney|3
Melbourne|MEL|-37.81|144.96|Australia/Melbourne|3
Brisbane|BNE|-27.47|153.03|Australia/Brisbane|2
Perth|PER|-31.95|115.86|Australia/Perth|2
Singapore|SIN|1.35|103.82|Asia/Singapore|3
Jakarta|CGK|-6.21|106.85|Asia/Jakarta|3
Bangkok|BKK|13.76|100.50|Asia/Bangkok|3
Manila|MNL|14.60|120.98|Asia/Manila|3
Hong Kong|HKG|22.32|114.17|Asia/Hong_Kong|3
Taipei|TPE|25.03|121.57|Asia/Taipei|3
Shanghai|PVG|31.23|121.47|Asia/Shanghai|3
Beijing|PEK|39.90|116.41|Asia/Shanghai|3
Seoul|ICN|37.57|126.98|Asia/Seoul|3
Tokyo|HND|35.68|139.69|Asia/Tokyo|3
Osaka|KIX|34.69|135.50|Asia/Tokyo|3
Sapporo|CTS|43.06|141.35|Asia/Tokyo|2
Delhi|DEL|28.61|77.21|Asia/Kolkata|3
Mumbai|BOM|19.08|72.88|Asia/Kolkata|3
Colombo|CMB|6.93|79.86|Asia/Colombo|2
Malé|MLE|4.18|73.51|Indian/Maldives|0
Tashkent|TAS|41.30|69.24|Asia/Tashkent|2
Dubai|DXB|25.20|55.27|Asia/Dubai|3
Doha|DOH|25.29|51.53|Asia/Qatar|2
Istanbul|IST|41.01|28.98|Europe/Istanbul|3
Athens|ATH|37.98|23.73|Europe/Athens|2
Cairo|CAI|30.04|31.24|Africa/Cairo|3
Nairobi|NBO|-1.29|36.82|Africa/Nairobi|2
Addis Ababa|ADD|9.03|38.74|Africa/Addis_Ababa|2
Johannesburg|JNB|-26.20|28.05|Africa/Johannesburg|3
Cape Town|CPT|-33.92|18.42|Africa/Johannesburg|2
Mauritius|MRU|-20.35|57.55|Indian/Mauritius|1
Lagos|LOS|6.52|3.38|Africa/Lagos|3
Dakar|DSS|14.72|-17.47|Africa/Dakar|2
Casablanca|CMN|33.57|-7.59|Africa/Casablanca|2
Lisbon|LIS|38.72|-9.14|Europe/Lisbon|2
Ponta Delgada|PDL|37.74|-25.67|Atlantic/Azores|0
Madrid|MAD|40.42|-3.70|Europe/Madrid|3
Barcelona|BCN|41.39|2.17|Europe/Madrid|3
Paris|CDG|48.86|2.35|Europe/Paris|3
London|LHR|51.51|-0.13|Europe/London|3
Dublin|DUB|53.35|-6.26|Europe/Dublin|2
Reykjavik|KEF|64.15|-21.94|Atlantic/Reykjavik|1
Amsterdam|AMS|52.37|4.90|Europe/Amsterdam|2
Frankfurt|FRA|50.11|8.68|Europe/Berlin|2
Munich|MUC|48.14|11.58|Europe/Berlin|2
Zurich|ZRH|47.38|8.54|Europe/Zurich|2
Rome|FCO|41.90|12.50|Europe/Rome|2
Copenhagen|CPH|55.68|12.57|Europe/Copenhagen|2
Oslo|OSL|59.91|10.75|Europe/Oslo|1
Stockholm|ARN|59.33|18.07|Europe/Stockholm|2
Helsinki|HEL|60.17|24.94|Europe/Helsinki|1
Warsaw|WAW|52.23|21.01|Europe/Warsaw|2
Vienna|VIE|48.21|16.37|Europe/Vienna|2
Tromsø|TOS|69.65|18.96|Europe/Oslo|0
Porto||41.15|-8.61|Europe/Lisbon|1
Seville||37.39|-5.98|Europe/Madrid|1
Valencia||39.47|-0.38|Europe/Madrid|1
Bilbao||43.26|-2.93|Europe/Madrid|1
Bordeaux||44.84|-0.58|Europe/Paris|1
Lyon||45.76|4.84|Europe/Paris|1
Marseille||43.30|5.37|Europe/Paris|1
Milan||45.46|9.19|Europe/Rome|2
Naples||40.85|14.27|Europe/Rome|2
Palermo||38.12|13.36|Europe/Rome|1
Geneva||46.20|6.14|Europe/Zurich|1
Brussels||50.85|4.35|Europe/Brussels|2
Hamburg||53.55|9.99|Europe/Berlin|2
Berlin||52.52|13.40|Europe/Berlin|2
Prague||50.08|14.44|Europe/Prague|1
Budapest||47.50|19.04|Europe/Budapest|2
Belgrade||44.79|20.45|Europe/Belgrade|1
Bucharest||44.43|26.10|Europe/Bucharest|2
Sofia||42.70|23.32|Europe/Sofia|1
Kyiv||50.45|30.52|Europe/Kiev|2
Minsk||53.90|27.57|Europe/Minsk|2
Riga||56.95|24.11|Europe/Riga|1
Edinburgh||55.95|-3.19|Europe/London|1
Manchester||53.48|-2.24|Europe/London|2
Bergen||60.39|5.32|Europe/Oslo|0
Moscow||55.76|37.62|Europe/Moscow|3
Ankara||39.93|32.86|Europe/Istanbul|2
Tbilisi||41.72|44.79|Asia/Tbilisi|1
Baku||40.41|49.87|Asia/Baku|2
Tehran||35.69|51.39|Asia/Tehran|3
Baghdad||33.31|44.37|Asia/Baghdad|2
Riyadh||24.71|46.68|Asia/Riyadh|2
Jeddah||21.49|39.19|Asia/Riyadh|2
Muscat||23.59|58.41|Asia/Muscat|1
Karachi||24.86|67.01|Asia/Karachi|3
Lahore||31.55|74.34|Asia/Karachi|3
Kabul||34.56|69.21|Asia/Kabul|2
Almaty||43.24|76.95|Asia/Almaty|1
Kolkata||22.57|88.36|Asia/Kolkata|3
Hyderabad||17.39|78.49|Asia/Kolkata|3
Chennai||13.08|80.27|Asia/Kolkata|3
Bengaluru||12.97|77.59|Asia/Kolkata|3
Dhaka||23.81|90.41|Asia/Dhaka|3
Kathmandu||27.72|85.32|Asia/Kathmandu|1
Yangon||16.87|96.20|Asia/Yangon|2
Hanoi||21.03|105.85|Asia/Bangkok|2
Ho Chi Minh City||10.82|106.63|Asia/Ho_Chi_Minh|3
Phnom Penh||11.56|104.92|Asia/Phnom_Penh|1
Kuala Lumpur||3.14|101.69|Asia/Kuala_Lumpur|2
Surabaya||-7.26|112.75|Asia/Jakarta|2
Denpasar||-8.65|115.22|Asia/Makassar|1
Darwin||-12.46|130.84|Australia/Darwin|0
Alice Springs||-23.70|133.88|Australia/Darwin|0
Adelaide||-34.93|138.60|Australia/Adelaide|1
Hobart||-42.88|147.33|Australia/Hobart|0
Wellington||-41.29|174.78|Pacific/Auckland|0
Christchurch||-43.53|172.64|Pacific/Auckland|0
Port Moresby||-9.44|147.18|Pacific/Port_Moresby|0
Guangzhou||23.13|113.26|Asia/Shanghai|3
Wuhan||30.59|114.31|Asia/Shanghai|3
Chengdu||30.57|104.07|Asia/Shanghai|3
Xi'an||34.34|108.94|Asia/Shanghai|3
Harbin||45.80|126.53|Asia/Shanghai|2
Ulaanbaatar||47.89|106.91|Asia/Ulaanbaatar|1
Vladivostok||43.12|131.89|Asia/Vladivostok|1
Novosibirsk||55.03|82.92|Asia/Novosibirsk|1
Yekaterinburg||56.84|60.65|Asia/Yekaterinburg|1
Irkutsk||52.29|104.28|Asia/Irkutsk|1
Khartoum||15.50|32.56|Africa/Khartoum|2
Kinshasa||-4.44|15.27|Africa/Kinshasa|3
Luanda||-8.84|13.23|Africa/Luanda|2
Accra||5.60|-0.19|Africa/Accra|2
Abidjan||5.36|-4.01|Africa/Abidjan|2
Kano||12.00|8.52|Africa/Lagos|2
Algiers||36.75|3.06|Africa/Algiers|2
Tunis||36.81|10.18|Africa/Tunis|1
Tripoli||32.89|13.19|Africa/Tripoli|1
Marrakesh||31.63|-7.98|Africa/Casablanca|1
Dar es Salaam||-6.79|39.21|Africa/Dar_es_Salaam|2
Kampala||0.35|32.58|Africa/Kampala|2
Lusaka||-15.39|28.32|Africa/Lusaka|1
Harare||-17.83|31.05|Africa/Harare|1
Maputo||-25.97|32.57|Africa/Maputo|1
Durban||-29.86|31.02|Africa/Johannesburg|2
Windhoek||-22.56|17.08|Africa/Windhoek|0
Antananarivo||-18.88|47.51|Indian/Antananarivo|1
Santiago|SCL|-33.45|-70.67|America/Santiago|3
Buenos Aires|EZE|-34.61|-58.40|America/Argentina/Buenos_Aires|3
São Paulo|GRU|-23.55|-46.63|America/Sao_Paulo|3
Rio de Janeiro|GIG|-22.91|-43.20|America/Sao_Paulo|3
Brasília|BSB|-15.79|-47.88|America/Sao_Paulo|2
Recife|REC|-8.05|-34.90|America/Recife|2
Fortaleza|FOR|-3.73|-38.52|America/Fortaleza|2
Lima|LIM|-12.05|-77.04|America/Lima|3
Quito|UIO|-0.18|-78.47|America/Guayaquil|2
Bogotá|BOG|4.71|-74.07|America/Bogota|3
Caracas|CCS|10.49|-66.88|America/Caracas|2
La Paz|LPB|-16.50|-68.15|America/La_Paz|2
Montevideo|MVD|-34.90|-56.16|America/Montevideo|2
Panama City|PTY|8.98|-79.52|America/Panama|2
Mexico City|MEX|19.43|-99.13|America/Mexico_City|3
Cancún|CUN|21.16|-86.85|America/Cancun|1
Havana|HAV|23.11|-82.37|America/Havana|2
Miami|MIA|25.76|-80.19|America/New_York|3
Atlanta|ATL|33.75|-84.39|America/New_York|3
New York|JFK|40.71|-74.01|America/New_York|3
Boston|BOS|42.36|-71.06|America/New_York|2
Washington|IAD|38.91|-77.04|America/New_York|3
Toronto|YYZ|43.65|-79.38|America/Toronto|3
Montreal|YUL|45.50|-73.57|America/Toronto|2
Chicago|ORD|41.88|-87.63|America/Chicago|3
Dallas|DFW|32.78|-96.80|America/Chicago|3
Houston|IAH|29.76|-95.37|America/Chicago|3
Denver|DEN|39.74|-104.99|America/Denver|2
Los Angeles|LAX|34.05|-118.24|America/Los_Angeles|3
San Francisco|SFO|37.77|-122.42|America/Los_Angeles|3
Seattle|SEA|47.61|-122.33|America/Los_Angeles|2
Vancouver|YVR|49.28|-123.12|America/Vancouver|2
Anchorage|ANC|61.22|-149.90|America/Anchorage|1
Mendoza||-32.89|-68.85|America/Argentina/Mendoza|1
Córdoba||-31.42|-64.18|America/Argentina/Cordoba|2
Concepción||-36.83|-73.05|America/Santiago|1
Antofagasta||-23.65|-70.40|America/Santiago|0
Asunción||-25.26|-57.58|America/Asuncion|2
Porto Alegre||-30.03|-51.23|America/Sao_Paulo|2
Salvador||-12.97|-38.50|America/Bahia|2
Belo Horizonte||-19.92|-43.94|America/Sao_Paulo|2
Manaus||-3.12|-60.02|America/Manaus|2
Belém||-1.46|-48.50|America/Belem|2
Guayaquil||-2.19|-79.89|America/Guayaquil|2
Medellín||6.25|-75.56|America/Bogota|2
Cusco||-13.53|-71.97|America/Lima|0
Santa Cruz||-17.78|-63.18|America/La_Paz|1
San Juan||18.47|-66.11|America/Puerto_Rico|1
Santo Domingo||18.49|-69.93|America/Santo_Domingo|2
Guatemala City||14.63|-90.51|America/Guatemala|2
San José||9.93|-84.08|America/Costa_Rica|1
Monterrey||25.69|-100.32|America/Monterrey|2
Guadalajara||20.67|-103.35|America/Mexico_City|2
New Orleans||29.95|-90.07|America/Chicago|1
Memphis||35.15|-90.05|America/Chicago|1
St. Louis||38.63|-90.20|America/Chicago|2
Kansas City||39.10|-94.58|America/Chicago|2
Minneapolis||44.98|-93.27|America/Chicago|2
Winnipeg||49.90|-97.14|America/Winnipeg|1
Calgary||51.05|-114.07|America/Edmonton|1
Salt Lake City||40.76|-111.89|America/Denver|1
Phoenix||33.45|-112.07|America/Phoenix|2
Las Vegas||36.17|-115.14|America/Los_Angeles|2
Portland||45.52|-122.68|America/Los_Angeles|1
Halifax||44.65|-63.58|America/Halifax|0
St. John's||47.56|-52.71|America/St_Johns|0
Nuuk||64.18|-51.72|America/Nuuk|0
`;

// Things worth a look that are not cities
const SIGHTS = `
Aconcagua|-32.65|-70.01
the Atacama desert|-23.5|-69.2
the Salar de Uyuni|-20.2|-67.5
Lake Titicaca|-15.8|-69.4
the Iguazú falls|-25.69|-54.44
the mouth of the Amazon|0.3|-49.8
Fernando de Noronha|-3.85|-32.42
Chimborazo|-1.47|-78.82
Popocatépetl|19.02|-98.62
Bermuda|32.30|-64.78
the Grand Canyon|36.1|-112.1
Mount Rainier|46.85|-121.76
Mount Shasta|41.41|-122.19
Death Valley|36.4|-116.9
Yellowstone|44.6|-110.5
Lake Superior|47.6|-87.8
Denali|63.07|-151.0
Cape Farewell|59.77|-43.9
the Faroe Islands|62.0|-6.8
Land's End|50.07|-5.72
the Azores|38.6|-28.0
Madeira|32.75|-17.0
Tenerife|28.27|-16.64
the Cape Verde islands|15.1|-23.6
Mont Blanc|45.83|6.86
the Matterhorn|45.98|7.66
Corsica|42.15|9.1
Etna|37.75|14.99
Vesuvius|40.82|14.43
Mount Olympus|40.09|22.36
Crete|35.24|24.9
Cyprus|35.1|33.3
the Bosphorus|41.12|29.07
the Suez Canal|30.5|32.34
Mount Ararat|39.7|44.3
the Caspian Sea|40.5|51.2
the Aral Sea|45.0|59.0
Everest|27.99|86.93
Lake Baikal|53.5|108.0
Mount Fuji|35.36|138.73
Jeju|33.38|126.55
Krakatoa|-6.10|105.42
Uluru|-25.34|131.04
Aoraki|-43.6|170.14
the Great Barrier Reef|-18.3|147.7
New Caledonia|-21.3|165.5
Mauna Kea|19.82|-155.47
Kilimanjaro|-3.07|37.35
Lake Victoria|-1.0|33.0
the Victoria Falls|-17.92|25.86
the Okavango Delta|-19.3|22.8
Mount Kenya|-0.15|37.31
Réunion|-21.13|55.53
the Seychelles|-4.68|55.49
Saint Helena|-15.95|-5.70
Ascension Island|-7.95|-14.36
Tristan da Cunha|-37.1|-12.28
Easter Island|-27.12|-109.35
the Galápagos|-0.6|-90.6
Midway|28.21|-177.38
Wake Island|19.28|166.65
Guam|13.45|144.78
Iwo Jima|24.78|141.32
Attu|52.9|172.9
Kamchatka|56.0|160.6
Jan Mayen|71.0|-8.3
Svalbard|78.5|16.0
`;

// Water to name when there is nothing else
const WATERS = `
the North Atlantic|45|-35|2500
the Labrador Sea|57|-52|700
the Norwegian Sea|67|3|700
the North Sea|56|3|350
the Bay of Biscay|45.5|-5|350
the western Mediterranean|40|5|450
the Ionian Sea|37.5|18.5|300
the Black Sea|43.3|34.5|450
the Red Sea|20.5|38.2|300
the Arabian Sea|15|64|1200
the Bay of Bengal|14|88|900
the Persian Gulf|27|51.3|300
the Atlantic near the equator|2|-28|2000
the South Atlantic|-25|-15|3000
the Gulf of Mexico|25.3|-90|800
the Caribbean|15|-73|1000
the South China Sea|13|114|900
the East China Sea|28.5|125|500
the Sea of Japan|40|135|500
the Philippine Sea|20|131|1200
the Coral Sea|-16|153|900
the Tasman Sea|-37|161|1000
the Bering Sea|58|-177|900
the Sea of Okhotsk|54|149|600
the North Pacific|42|-170|4000
the tropical Pacific|0|-165|5000
the South Pacific|-35|-130|5000
the Indian Ocean|-15|78|3500
the Southern Ocean|-60|0|2400
the Southern Ocean|-60|75|2400
the Southern Ocean|-60|150|2400
the Southern Ocean|-60|-135|2400
the Southern Ocean|-60|-65|1600
the Mozambique Channel|-18|41.5|450
the Timor Sea|-11|127|450
the Java Sea|-5|111|400
the Tyrrhenian Sea|40|12|250
the Baltic|58|20|300
the Arctic Ocean|80|0|1800
`;

const D2R = Math.PI / 180;
const rows = (s) => s.trim().split("\n").map((l) => l.split("|"));
export const CITIES = rows(RAW).map(([name, code, lat, lon, tz, size]) => ({ name, code, lat: lat * D2R, lon: lon * D2R, tz, size: +size, city: true }));
export const PLACES = CITIES.concat(rows(SIGHTS).map(([name, lat, lon]) => ({ name, lat: lat * D2R, lon: lon * D2R, size: -1, city: false })));
export const SEAS = rows(WATERS).map(([name, lat, lon, r]) => ({ name, lat: lat * D2R, lon: lon * D2R, r: +r }));
// More points for the clock alone, so that the nearest one is on the right side of a border
export const ZONES = `52.3 77 Asia/Almaty;54.9 69.2 Asia/Almaty;53.2 63.6 Asia/Almaty;51.2 71.4 Asia/Almaty;50.4 80.3 Asia/Almaty;47.8 67.7 Asia/Almaty;50.3 57.2 Asia/Almaty;47.1 51.9 Asia/Almaty;49.8 86 Asia/Almaty;42.9 74.6 Asia/Bishkek;38.6 68.8 Asia/Dushanbe;37.9 58.4 Asia/Ashgabat;36.3 59.6 Asia/Tehran;30.3 57.1 Asia/Tehran;43.8 87.6 Asia/Shanghai;39.5 76 Asia/Shanghai;41.8 86.1 Asia/Shanghai;42.8 93.5 Asia/Shanghai;36 103.8 Asia/Shanghai;29.7 91.1 Asia/Shanghai;40.8 111.7 Asia/Shanghai;49.2 119.7 Asia/Shanghai;47.9 91.6 Asia/Hovd;49.6 100.2 Asia/Ulaanbaatar;46.4 114 Asia/Ulaanbaatar;55 73.4 Asia/Omsk;56 92.9 Asia/Krasnoyarsk;69.3 88.2 Asia/Krasnoyarsk;66.1 76.7 Asia/Yekaterinburg;61.2 73.4 Asia/Yekaterinburg;67.5 64 Asia/Yekaterinburg;62 129.7 Asia/Yakutsk;71.6 128.9 Asia/Yakutsk;52 113.5 Asia/Yakutsk;59.6 150.8 Asia/Magadan;64.7 177.5 Asia/Anadyr;53 158.6 Asia/Kamchatka;47 142.7 Asia/Sakhalin;53.2 50.1 Europe/Samara;64.5 40.5 Europe/Moscow;69 33.1 Europe/Moscow;45 39 Europe/Moscow;61.7 50.8 Europe/Moscow;69.6 19 Europe/Oslo;63.4 10.4 Europe/Oslo;64.1 -21.9 Atlantic/Reykjavik;62.5 -114.4 America/Edmonton;63.7 -68.5 America/Iqaluit;74.7 -95 America/Winnipeg;58.8 -94.2 America/Winnipeg;53.3 -60.4 America/Halifax;60.7 -135 America/Whitehorse;50.4 -104.6 America/Regina;48.4 -89.2 America/Toronto;53.7 -78 America/Toronto;58.1 -68.4 America/Toronto;67 -50.7 America/Nuuk;72.8 -56 America/Nuuk;64.8 -147.7 America/Anchorage;45.8 -108.5 America/Denver;43.6 -116.2 America/Boise;46.8 -100.8 America/Chicago;35.1 -106.6 America/Denver;36.2 -86.8 America/Chicago;38 -84.5 America/New_York;42.3 -83 America/New_York;-18 122.2 Australia/Perth;-30.7 121.5 Australia/Perth;-31.7 128.9 Australia/Perth;-19.3 146.8 Australia/Brisbane;-20.7 139.5 Australia/Brisbane;-23.4 144.3 Australia/Brisbane;-32 141.5 Australia/Broken_Hill;-15.6 -56.1 America/Cuiaba;-8.8 -63.9 America/Porto_Velho;-10 -67.8 America/Rio_Branco;-10.2 -48.3 America/Araguaina;2.8 -60.7 America/Boa_Vista;-20.4 -54.6 America/Campo_Grande;-2.5 -44.3 America/Fortaleza;-24.8 -65.4 America/Argentina/Salta;-45.9 -67.5 America/Argentina/Catamarca;-53.2 -70.9 America/Punta_Arenas;13.5 2.1 Africa/Niamey;17 8 Africa/Niamey;12.1 15 Africa/Ndjamena;18 19 Africa/Ndjamena;22.8 5.5 Africa/Algiers;27.9 -0.3 Africa/Algiers;27 14.4 Africa/Tripoli;24.2 23.3 Africa/Tripoli;12.6 -8 Africa/Bamako;16.8 -3 Africa/Bamako;4.4 18.6 Africa/Bangui;4.9 31.6 Africa/Juba;24.1 32.9 Africa/Cairo;25.5 29 Africa/Cairo;13.6 25.3 Africa/Khartoum;0.5 25.2 Africa/Lubumbashi;-11.7 27.5 Africa/Lubumbashi;-5.9 22.4 Africa/Lubumbashi;-15 39.3 Africa/Maputo;-24.7 25.9 Africa/Gaborone;-12.8 15.7 Africa/Luanda;18.1 -16 Africa/Nouakchott;20.5 -13 Africa/Nouakchott;0.4 9.5 Africa/Libreville;3.9 11.5 Africa/Douala;2 45.3 Africa/Mogadishu;15.4 44.2 Asia/Aden;-0.5 117.1 Asia/Makassar;-2.5 140.7 Asia/Jayapura;-5.1 119.4 Asia/Makassar`.split(";").map((l) => l.split(" ")).map(([lat, lon, tz]) => ({ lat: lat * D2R, lon: lon * D2R, tz })).concat(CITIES.filter((c) => c.tz));
export const byCode = Object.fromEntries(CITIES.filter((c) => c.code).map((c) => [c.code, c]));

export const ROUTES = (
  "SCL-MAD SCL-LIM SCL-AKL SCL-SYD SCL-JFK SCL-MIA SCL-GRU EZE-MAD EZE-MIA GRU-LIS GRU-CDG GRU-JNB GRU-LHR GIG-LIS FOR-LIS REC-LIS " +
  "LIM-MAD LIM-LAX BOG-MAD BOG-JFK UIO-MIA PTY-GRU MEX-MAD MEX-CDG MEX-JFK MIA-LHR MIA-LAX ATL-JNB JFK-LHR JFK-LIS JFK-CDG JFK-LAX JFK-SFO " +
  "BOS-KEF BOS-SEA IAD-FRA YYZ-LHR YYZ-YVR YUL-CDG ORD-LHR ORD-HND ORD-SFO DFW-HNL DFW-LAX IAH-ANC DEN-LHR DEN-MIA LAX-HND LAX-SYD LAX-HNL LAX-PPT LAX-LHR " +
  "LAX-AKL SFO-HND SFO-SIN SFO-HNL SEA-ICN SEA-HNL YVR-SYD YVR-HND YVR-HNL ANC-HNL HNL-HND HNL-SYD HNL-AKL HNL-KIX AKL-SIN AKL-HND AKL-PPT AKL-NAN NAN-SYD " +
  "SYD-SIN SYD-HND SYD-JNB SYD-HKG MEL-DEL MEL-DXB BNE-SIN PER-LHR PER-SIN PER-JNB SIN-LHR SIN-HND SIN-BOM SIN-DXB CGK-HND BKK-LHR BKK-SYD BKK-ICN MNL-HND " +
  "MNL-SIN HKG-LHR HKG-SIN HKG-DEL TPE-HND PVG-CDG PVG-SIN PEK-FRA ICN-FRA ICN-SIN HND-HEL HND-CTS HND-SIN DEL-LHR DEL-SIN BOM-LHR CMB-DXB MLE-DXB TAS-IST " +
  "DXB-LHR DXB-CPT DXB-MRU DOH-GRU DOH-LHR IST-JFK IST-LHR ATH-JFK CAI-LHR CAI-JNB NBO-LHR NBO-BOM ADD-FRA ADD-GRU JNB-LHR JNB-CPT CPT-LHR CPT-AMS MRU-CDG LOS-LHR " +
  "DSS-CDG DSS-LIS CMN-JFK LIS-PDL LIS-FCO MAD-HEL BCN-ARN CDG-ATH LHR-ATH LHR-KEF DUB-MAD KEF-CPH AMS-LIS FRA-LIS MUC-LIS ZRH-LIS OSL-TOS ARN-ATH WAW-LIS VIE-LHR AMS-JFK CPH-LAX LHR-SEA LHR-PVG LHR-GIG LHR-YVR CDG-HND CDG-PPT PPT-SCL SFO-PPT JFK-HKG JFK-JNB JFK-ICN ICN-HNL ICN-AKL ICN-LAX PVG-LAX PVG-SYD PEK-DEL TPE-SFO MNL-HNL MNL-SYD SIN-PER SIN-MLE SIN-CMB SIN-FRA HKG-PER HKG-SYD BKK-DEL BKK-HND CGK-SYD CGK-PER PER-SYD PER-DXB PER-MRU SYD-AKL SYD-SCL SYD-DXB MEL-SIN MEL-SCL BNE-HND BNE-AKL MRU-JNB MRU-PER MRU-SIN DEL-CDG DEL-HND BOM-DXB BOM-CPT DXB-SCL DXB-JNB DXB-GRU DXB-MNL DXB-FRA DXB-ICN ADD-CPT ADD-LHR ADD-BOM NBO-JNB NBO-BKK NBO-CDG NBO-DXB LOS-JNB LOS-JFK LOS-GRU DSS-JFK DSS-JNB CPT-GRU CPT-JFK JNB-FRA KEF-JFK KEF-SEA KEF-DUB ANC-SEA ANC-ORD ANC-KEF PTY-SCL PTY-LAX PTY-MVD MIA-GRU MIA-LIM BOG-SCL LIM-GRU LIM-EZE GRU-MAD REC-MAD IST-SIN IST-ICN IST-GRU IST-CPT IST-HND TAS-ICN TAS-DEL HEL-SIN HEL-DEL HEL-BKK ARN-BKK FRA-GRU FRA-JNB FRA-HND FRA-SEA CAI-JFK CMN-GRU CMN-YUL"
).split(" ").map((r) => r.split("-"));

// Outlines of the land, longitude then latitude. Coarse on purpose: a few tens of kilometres at best.
export const LAND = [
  // North America
  "-168 65.6 -162 66.5 -166 68.3 -156.5 71.3 -141 69.7 -128 70 -115 68.2 -108 68 -95 67.8 -94 71.8 -90 69 -85 69.5 -82 67.5 -87 64.5 -93 62 -94.5 59 -92.5 57 -85 55.3 -82.3 53 -80.5 51.3 -78.8 52.5 -79 54.8 -76.6 57 -78 60 -77.5 62.4 -73 62 -69.5 60.8 -69.5 58.8 -65 60.2 -64 58 -61 55.5 -56 52.8 -57.5 51.3 -60 50.2 -66.5 50.2 -70.5 47 -65 49.2 -64.3 48 -65 46.4 -61.2 45.6 -64.5 43.8 -66 45 -67.5 44.6 -70.3 43.5 -70.6 41.9 -74 40.6 -75.5 39.4 -76 37 -75.7 35.3 -78 33.9 -81 32 -81.4 30.4 -80 27 -80.4 25.2 -81.8 26 -82.8 28 -84 30 -86 30.4 -89 30.3 -90 29.2 -94 29.6 -97.2 27.8 -97.6 24 -97.3 21.5 -95.5 18.7 -92.5 18.6 -90.6 19.8 -90.3 21.1 -87 21.6 -87.6 19 -88.4 16 -84 15.9 -83.4 14 -83.7 11 -82 9 -79.6 9.6 -77.3 8.6 -78.4 8 -80.2 8.3 -80.5 7.3 -83 8.2 -85.7 10 -87.5 13 -91.5 14 -94.5 16.2 -97.5 15.9 -101.7 17.7 -105.6 20.3 -105.6 22.5 -109.3 25.8 -112.8 30 -114.7 31.7 -112 28 -109.5 23.2 -112.2 25.5 -115 28.2 -116 30.5 -117.2 32.6 -118.5 34 -120.6 34.6 -122.5 37.4 -124.3 40.4 -124 44.5 -124.6 48.3 -122.4 47.3 -123.2 49.2 -127.5 51 -130.4 54.5 -134 58.2 -139.7 59.6 -146 60.8 -151.5 59.3 -151 61 -154 58.5 -158.5 56 -164.5 54.6 -158 58.4 -162 58.7 -165.8 61.5 -161 64.3 -166 64.5",
  // Greenland
  "-73 78.2 -60 82 -33 83.5 -18 80 -20 75 -23 71 -32 68.2 -40 65 -43.5 60 -48.5 61 -52 64.2 -53.6 67.5 -51 70 -56 74 -66 76",
  // Baffin, Victoria, Ellesmere and others
  "-72 72 -62 66.7 -65 63 -71 63 -78 65 -73 68 -88 70.5 -88 73.6 -80 73.6", "-117 70 -105 69 -101 70 -105 73 -115 73.3", "-90 76.5 -78 76.4 -65 82 -70 83 -90 82", "-125 72 -117 71.5 -116 75.8 -124 74.2",
  // Newfoundland, Vancouver Island, Cuba, Hispaniola, Puerto Rico, Jamaica
  "-59.3 47.7 -53 46.7 -52.8 48 -55.6 50 -55.6 51.5 -57.3 50.6", "-128.2 50.6 -123.4 48.4 -124 49.3 -126 50.4", "-84.9 21.9 -82 22.7 -77.5 20 -74.2 20.2 -77 21.6 -81 23.1", "-74.4 18.4 -71.5 17.7 -68.4 18.3 -70 19.8 -73.3 19.9", "-67.2 18 -65.7 18.1 -65.7 18.5 -67.2 18.5", "-78.3 18.3 -76.3 17.9 -76.8 18.5",
  // South America
  "-77.3 8.6 -75.5 10.6 -71.7 12.3 -71.3 10.9 -68 11.3 -64 10.3 -61.9 10.6 -60 8.5 -57 6 -51.7 4.4 -50 1.5 -48.5 -0.8 -44.3 -2.6 -40 -2.9 -37 -4.8 -35.2 -5.3 -34.8 -8 -37 -11 -39 -13.5 -39 -17.5 -40.5 -21 -42 -22.9 -46.3 -24 -48.6 -26 -48.8 -28.5 -52 -33 -55 -34.9 -58.2 -34 -57.2 -36 -58 -38.3 -62.2 -39 -65 -41 -63.7 -42.5 -65.5 -45 -67.5 -46.3 -65.8 -48 -69 -50.7 -68.4 -52.4 -65.2 -54.7 -68.5 -55.5 -72.5 -53.8 -75 -51 -75.4 -47 -73 -44 -73.8 -41 -73.6 -37.3 -71.6 -33.5 -71.6 -30 -70.5 -25.5 -70.2 -19 -72 -17.3 -76.2 -14 -77.2 -12 -79.8 -7.5 -81.3 -5.5 -80 -3.3 -81 -2 -80 0.7 -77.5 3.8 -77.6 7",
  // Africa
  "-6 35.8 -2 35.1 3 36.9 10.2 37.3 11 34.5 15.3 32.3 19.5 30.4 22 32.9 29 30.9 32.4 31.2 33 28.8 35.5 24 37.3 20.8 39.3 15.8 43.3 12 43.5 11.4 51.2 11.9 50.8 9.4 47.8 4.4 43 -0.4 40 -3 38.8 -6.3 40.6 -10.7 40.7 -15 35.5 -20 35.5 -24 32.8 -26 32.4 -28.5 30 -31.4 26 -33.8 20 -34.8 18.3 -34 17 -29.5 14.6 -23 11.8 -17.5 13.7 -12 12.2 -6 9 -1 9.6 3.8 6.8 4.3 4.3 6.3 1 5.9 -2.5 5 -7.5 4.4 -11.3 6.8 -13.3 9 -16.7 12.4 -17.4 14.7 -16.3 19.5 -17 21 -14.8 25 -11.4 28.2 -9.7 30.5 -8.5 33.3",
  "44 -20 43.8 -17 47.5 -15 49.2 -12.1 50.4 -15.5 47.2 -25 45 -25.5 43.4 -22.5",
  // Eurasia
  "-9 43.2 -1.8 43.4 -1.2 46 -4.6 48 -1.5 48.7 1.6 50.6 4 52 7 53.6 8.6 54 8.2 57 10.6 57.6 10 55 11 54.1 14.3 53.9 18.6 54.6 21 55.3 21.3 57.4 24.3 57.2 23.5 59.2 28 59.6 30 60 25 60.2 22.6 60.2 21.4 61.5 22 63.3 25.3 65 22.5 65.8 17.6 62 17.2 60.7 18.9 59.8 16.5 57 15.9 56.1 14.2 55.4 12.8 55.5 11.2 59 10.5 59.4 7 58.1 5.2 60 5.2 62 11 64.6 15 68 20 70 28 71.1 31 70.3 41 67 40 66.2 34.8 64.4 38 64 40.3 64.7 44 66 44 68.3 54 68.3 60 69.6 67 69 67.5 72.5 72.8 72.8 72 68 74.5 73 87 75 104 77.7 113.5 73.6 128 72.5 140 72.6 160 69.7 170 70 180 68.9 180 65 177.5 64.7 179 62.4 170 60 163.5 59.8 162 57.8 163 56 160 53 156.8 51 155.6 55 156.8 57.8 164 62.5 160 61.8 155 59.4 142.5 59.3 135.3 54.7 141.3 53.3 140.4 48.5 135.5 44 131 42.6 127.6 39.8 129.4 37 129.2 35.2 126.4 34.5 126.8 37 125 38 125 39.6 121.3 38.9 122 40.7 118 39.1 119 37.3 122.4 37.2 119.3 34.9 121.8 32 122 30 119.6 25.5 116.7 23.2 110.5 21.2 108.2 21.6 105.8 19 109.2 13 107 10.4 104.8 8.6 105 10.5 102.7 12 100.9 13.4 99.3 11 100.3 8.3 103.4 4.5 104.2 1.4 101.3 2.9 100.3 6 98.4 8.2 98.7 12 97.6 16.4 94.4 16 94.2 18.8 91.8 22.5 87 21.4 82.3 16.7 80.2 15.3 79.9 10.4 77.5 8.1 76.2 10.3 73.4 16 72.7 20.9 70.4 20.9 69 22.3 66.7 24.9 61.7 25.1 57.2 25.7 56.4 27.1 51.5 27.9 50 30 48 30 48.6 28 50.2 26.6 51 24.8 51.6 25.9 51.6 24.3 54.3 24.2 56.3 26.2 56.6 24.4 59.8 22.4 57.8 19 55 17 52 15.6 45 12.8 43.3 12.7 42.7 16.6 39.1 21.4 35 28.1 34.9 29.5 32.7 29.9 34.3 31.3 36 34.6 36 36.8 30.6 36.8 27.3 37 26.3 39 27 40.4 29.1 41.2 31.4 41.2 35 42 38 41 41.6 41.6 39 44 37.4 45.3 39.2 47.2 35 46.2 36.5 45.3 33.7 44.4 32.6 46 30.6 46.2 28.6 44 28 42 29 41.1 26.2 40.7 24 40.7 22.7 40.4 24 38 23 36.5 21.3 37.7 19.4 41.6 15 44.2 13.7 45.6 12.3 45.3 12.4 44.2 14 42.5 18.5 40.1 16.8 40.3 17 39 16 37.9 15.8 40 12.3 41.7 10.2 43.9 7.4 43.7 3.2 43.2 3.2 41.9 0.2 40 -0.4 38 -2.1 36.7 -5.5 36.1 -6.4 36.9 -8.9 37 -9.5 38.7 -8.8 41",
  // Wrapping far east tip
  "-180 68.9 -175 67.3 -170 66.1 -173 64.3 -180 65",
  // Britain, Ireland, Iceland
  "-5.6 50 1.3 51.2 1.7 52.6 0.2 53 -1.6 55 -2 57.6 -4 57.7 -3 58.6 -5 58.5 -5.7 56.5 -4.9 54.8 -3 54 -4.5 53.2 -4.8 52 -3 51.4", "-10 51.7 -6.3 52.2 -6 53.5 -5.6 54.6 -7.3 55.3 -10 54.2", "-22.5 63.9 -18.8 63.4 -13.6 65 -16 66.4 -22.5 66.4 -24 65.6",
  // Sicily, Sardinia, Corsica, Crete, Cyprus, Majorca
  "12.5 37.8 15.1 36.7 15.5 38.2 13 38.2", "8.4 39 9.6 39.2 9.6 41.1 8.3 40.8", "8.7 41.5 9.4 41.6 9.4 43 8.6 42.4", "23.5 35.3 26.3 35 25.8 35.4 23.7 35.6", "32.3 34.9 33.6 34.8 34.5 35.6 33 35.4", "2.4 39.5 3.1 39.3 3.4 39.8 3 39.9",
  // Svalbard, Novaya Zemlya
  "11 79 17 76.6 25 78.5 25 80.2 15 80", "52 71 57.5 70.7 62 74.5 68.5 76.7 60 76 55 73.3",
  // Japan, Sakhalin, Taiwan, Hainan, Sri Lanka
  "130.2 32 131.4 31.4 132 33.6 130.9 34 129.8 33.3", "132.4 33.9 133 32.8 134.7 34.2", "131 34.4 135 33.6 136.9 34.4 139 34.7 140.8 35.6 142 39.5 141.4 41.4 140 40 138.5 37.3 136 36", "140 41.6 143.2 42 145.5 43.4 141.8 45.4", "142 46.2 143.5 47 143.2 52.5 142.4 54.2 141.8 51", "120.1 23 120.8 22 121.9 25 121 25", "108.7 19.2 110.3 18.6 111 20 109.3 20", "79.8 8.2 80.2 6 81.8 7 80.3 9.7",
  // Philippines
  "120.3 16 120.6 13.9 124 12.8 121.6 14.5 122.3 18.4 120.7 18.4", "122 7 125.6 5.8 126.4 8 125.4 9.7 123.5 8.5", "122 11 123.2 9.2 125.2 11.2 124 11.5",
  // Indonesia, Borneo, New Guinea
  "95.3 5.6 98.4 4 103.5 -1 106 -3.2 105.8 -5.8 102.3 -4 98.7 1.6", "105.3 -6.6 108.6 -6.7 114.4 -7.6 114.5 -8.7 108 -7.8", "109 1.6 110.2 -2.8 114.5 -4 116.3 -3.3 117.6 1 119 5 117 7 113 3.2", "119 -3.4 120.4 -5.5 120.8 -3 122.6 -4.5 121.4 -1 125 1.4 120.8 1.2", "114.6 -8.2 115.6 -8.2 119 -8.4 123 -8.4 119 -9 115.2 -8.8", "131 -0.8 134 -0.9 138 -1.7 144.6 -3.9 147.8 -6 150.8 -10.4 147 -9.4 143 -9.2 138.2 -8.3 137.8 -5.3 133 -4", "148.5 -5.8 152 -4.4 152.2 -5.4 150 -6.4",
  // Australia, Tasmania, New Zealand
  "113.7 -22.6 114 -26.5 115.7 -31.7 115 -34.2 118 -35 123.8 -33.9 129 -31.7 131.3 -31.5 135.5 -34.7 137.8 -32.6 138.5 -35.6 140.8 -38 146.3 -39 150 -37.4 153 -31 153.5 -28 153 -25.3 149.3 -21.5 146 -18.8 145.3 -15 143.6 -14.3 142.5 -10.7 141.6 -13 141 -17.5 139 -17.4 135.5 -15 137 -12.2 132.6 -11.4 130.3 -13 129 -15 126 -14 122.2 -18 119 -20", "144.7 -40.7 148.3 -40.9 147.9 -43.2 146 -43.6", "172.7 -34.5 175.5 -36.6 178.5 -37.7 177 -39.6 175.2 -41.6 174 -39.3 174.8 -38", "172.7 -40.6 174.3 -41.7 172.8 -43.9 170.7 -45.9 168.4 -46.6 166.6 -45.8",
  // Small islands that matter to somebody in a window seat
  "-159.8 21.9 -159.3 21.9 -159.4 22.2 -159.7 22.2", "-158.2 21.3 -157.7 21.3 -157.7 21.5 -158.1 21.7", "-156.7 20.8 -156 20.7 -156.3 21", "-156 19.1 -155.6 18.9 -154.8 19.5 -155.9 20.2", "177.3 -18 178.6 -18.1 178.3 -17.4 177.5 -17.4", "178.7 -17 180 -16.2 179.9 -16.7", "164 -20.2 166.9 -22.3 166.4 -22.3 164.2 -20.6", "-149.6 -17.7 -149.2 -17.8 -149.3 -17.5 -149.6 -17.5", "57.3 -20.4 57.8 -20.4 57.6 -20 57.4 -20.2", "55.2 -21.2 55.8 -21.3 55.5 -20.9", "-25.9 37.8 -25.1 37.75 -25.5 37.9", "-28.8 38.55 -28.1 38.4 -28.2 38.7", "-17.2 32.75 -16.7 32.7 -16.9 32.87", "-16.9 28.3 -16.5 28 -16.1 28.55", "-15.8 27.9 -15.4 27.8 -15.5 28.15", "126.2 33.3 126.9 33.4 126.5 33.55", "103.7 1.25 104 1.33 103.8 1.47", "-60 -51.3 -57.8 -51.4 -58.5 -52 -61 -52.2",
].map((s) => s.split(" ").map(Number));

// Inland water big enough to see from everywhere
export const LAKES = [
  "47 45 47.6 42.8 49.4 40.4 49 38 51 36.7 53.8 37 53.7 39.6 53 42 51 44.5 53 46.8 49.2 46.4", "-92 46.7 -88 46.8 -84.6 46.5 -86 48.7 -89 48", "-87.8 42 -86.4 42 -86.3 44 -85 45.8 -87.6 45", "-82.5 43 -81.7 43.4 -80 44.6 -84 46 -83.4 44", "-83.4 41.6 -81 41.7 -79 42.8 -82 42.3", "-79.7 43.2 -76.4 43.5 -76.6 44 -79 43.8",
  "31.7 -0.5 32 -2.5 34 -1.8 34 0.2", "29.2 -3.4 30.8 -8.5 30.3 -8.7 29 -4", "104 51.6 107 52.4 109.8 55.5 109 55.6 105.5 52.4", "30.8 60.6 32.6 60.2 32 61.6 30.2 61.4",
].map((s) => s.split(" ").map(Number));

// Where almost nobody lives, so no lights: ellipses of lon, lat, half widths
export const EMPTY = [
  [10, 23, 26, 7], [-5, 21, 12, 6], [135, -25, 17, 8], [-63, -5, 9, 6], [-40, 72, 25, 12], [-95, 63, 45, 9], [100, 66, 80, 8], [90, 35, 11, 5], [105, 43, 9, 3], [51, 20, 7, 4], [22, -22, 4, 6], [23, 2, 6, 5], [60, 40, 8, 4], [-70, -47, 5, 8], [-68.5, -23, 1.8, 5], [141, -5, 9, 4], [-116, 40, 3, 3], [114, 1, 3, 3], [83, 40, 8, 3],
];

const inside = (P, x, y) => {
  let c = false;
  for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) if (P[i + 1] > y !== P[j + 1] > y && x < ((P[j] - P[i]) * (y - P[i + 1])) / (P[j + 1] - P[i + 1]) + P[i]) c = !c;
  return c;
};
export const isLand = (lat, lon) => LAND.some((P) => inside(P, lon, lat)) && !LAKES.some((P) => inside(P, lon, lat));
