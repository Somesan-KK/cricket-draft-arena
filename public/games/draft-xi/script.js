
/* ================= DEFAULT PLAYER POOL ================= */
const DEFAULT_POOL = [
 {name:"Virat Kohli", country:"India", overall:96, bat:97, power:80, anchor:92, keep:10, seam:10, spin:10, death:5, captaincy:88, fielding:82},
 {name:"Rohit Sharma", country:"India", overall:92, bat:93, power:88, anchor:75, keep:10, seam:10, spin:10, death:5, captaincy:80, fielding:65},
 {name:"MS Dhoni", country:"India", overall:90, bat:80, power:82, anchor:60, keep:96, seam:5, spin:5, death:10, captaincy:97, fielding:88},
 {name:"Jasprit Bumrah", country:"India", overall:94, bat:20, power:10, anchor:5, keep:5, seam:95, spin:10, death:97, captaincy:55, fielding:65},
 {name:"Ravindra Jadeja", country:"India", overall:88, bat:70, power:65, anchor:55, keep:5, seam:20, spin:92, death:40, captaincy:60, fielding:95},
 {name:"KL Rahul", country:"India", overall:85, bat:87, power:70, anchor:80, keep:70, seam:5, spin:5, death:5, captaincy:55, fielding:70},
 {name:"Hardik Pandya", country:"India", overall:87, bat:78, power:90, anchor:45, keep:5, seam:78, spin:10, death:70, captaincy:70, fielding:80},
 {name:"Rishabh Pant", country:"India", overall:86, bat:82, power:88, anchor:40, keep:88, seam:5, spin:5, death:5, captaincy:50, fielding:70},
 {name:"Mohammed Shami", country:"India", overall:88, bat:15, power:5, anchor:5, keep:5, seam:92, spin:10, death:85, captaincy:35, fielding:60},
 {name:"Yuzvendra Chahal", country:"India", overall:83, bat:15, power:5, anchor:5, keep:5, seam:10, spin:93, death:40, captaincy:40, fielding:55},
 {name:"Shubman Gill", country:"India", overall:87, bat:90, power:75, anchor:85, keep:5, seam:5, spin:5, death:5, captaincy:50, fielding:68},
 {name:"Suryakumar Yadav", country:"India", overall:88, bat:88, power:93, anchor:50, keep:5, seam:5, spin:5, death:5, captaincy:45, fielding:75},
 {name:"Steve Smith", country:"Australia", overall:93, bat:96, power:70, anchor:94, keep:5, seam:15, spin:15, death:5, captaincy:85, fielding:80},
 {name:"David Warner", country:"Australia", overall:90, bat:91, power:87, anchor:78, keep:5, seam:5, spin:5, death:5, captaincy:55, fielding:65},
 {name:"Pat Cummins", country:"Australia", overall:92, bat:35, power:20, anchor:10, keep:5, seam:94, spin:10, death:88, captaincy:82, fielding:70},
 {name:"Glenn Maxwell", country:"Australia", overall:87, bat:82, power:96, anchor:35, keep:5, seam:45, spin:55, death:35, captaincy:55, fielding:90},
 {name:"Mitchell Starc", country:"Australia", overall:90, bat:25, power:10, anchor:5, keep:5, seam:93, spin:5, death:92, captaincy:45, fielding:65},
 {name:"Adam Zampa", country:"Australia", overall:82, bat:15, power:5, anchor:5, keep:5, seam:10, spin:90, death:45, captaincy:40, fielding:60},
 {name:"Travis Head", country:"Australia", overall:86, bat:88, power:90, anchor:60, keep:5, seam:15, spin:5, death:5, captaincy:45, fielding:70},
 {name:"Marnus Labuschagne", country:"Australia", overall:83, bat:85, power:55, anchor:90, keep:5, seam:25, spin:15, death:5, captaincy:40, fielding:72},
 {name:"Joe Root", country:"England", overall:92, bat:94, power:65, anchor:93, keep:5, seam:15, spin:35, death:5, captaincy:78, fielding:75},
 {name:"Ben Stokes", country:"England", overall:90, bat:85, power:88, anchor:60, keep:5, seam:75, spin:10, death:60, captaincy:85, fielding:82},
 {name:"Jos Buttler", country:"England", overall:90, bat:86, power:92, anchor:45, keep:90, seam:5, spin:5, death:5, captaincy:65, fielding:70},
 {name:"Jofra Archer", country:"England", overall:88, bat:20, power:10, anchor:5, keep:5, seam:92, spin:5, death:88, captaincy:40, fielding:68},
 {name:"Jonny Bairstow", country:"England", overall:84, bat:83, power:85, anchor:55, keep:75, seam:5, spin:5, death:5, captaincy:40, fielding:65},
 {name:"Moeen Ali", country:"England", overall:80, bat:65, power:70, anchor:40, keep:5, seam:20, spin:78, death:30, captaincy:50, fielding:70},
 {name:"Babar Azam", country:"Pakistan", overall:93, bat:95, power:72, anchor:92, keep:5, seam:5, spin:5, death:5, captaincy:80, fielding:70},
 {name:"Shaheen Afridi", country:"Pakistan", overall:89, bat:15, power:5, anchor:5, keep:5, seam:94, spin:5, death:87, captaincy:55, fielding:60},
 {name:"Shadab Khan", country:"Pakistan", overall:82, bat:55, power:60, anchor:35, keep:5, seam:15, spin:82, death:35, captaincy:60, fielding:75},
 {name:"Mohammad Rizwan", country:"Pakistan", overall:85, bat:83, power:65, anchor:78, keep:88, seam:5, spin:5, death:5, captaincy:62, fielding:65},
 {name:"Kane Williamson", country:"New Zealand", overall:91, bat:93, power:60, anchor:95, keep:5, seam:10, spin:15, death:5, captaincy:90, fielding:70},
 {name:"Trent Boult", country:"New Zealand", overall:89, bat:20, power:5, anchor:5, keep:5, seam:93, spin:5, death:85, captaincy:45, fielding:65},
 {name:"Devon Conway", country:"New Zealand", overall:84, bat:87, power:70, anchor:82, keep:60, seam:5, spin:5, death:5, captaincy:35, fielding:65},
 {name:"Tim Southee", country:"New Zealand", overall:83, bat:25, power:10, anchor:5, keep:5, seam:88, spin:5, death:78, captaincy:60, fielding:60},
 {name:"Quinton de Kock", country:"South Africa", overall:87, bat:86, power:83, anchor:65, keep:90, seam:5, spin:5, death:5, captaincy:40, fielding:68},
 {name:"Kagiso Rabada", country:"South Africa", overall:90, bat:20, power:10, anchor:5, keep:5, seam:93, spin:5, death:90, captaincy:50, fielding:65},
 {name:"David Miller", country:"South Africa", overall:84, bat:75, power:92, anchor:35, keep:5, seam:5, spin:5, death:5, captaincy:35, fielding:65},
 {name:"Aiden Markram", country:"South Africa", overall:81, bat:78, power:68, anchor:75, keep:5, seam:35, spin:30, death:20, captaincy:66, fielding:75},
 {name:"Chris Gayle", country:"West Indies", overall:87, bat:85, power:97, anchor:50, keep:5, seam:5, spin:5, death:5, captaincy:45, fielding:45},
 {name:"Andre Russell", country:"West Indies", overall:86, bat:68, power:95, anchor:20, keep:5, seam:70, spin:5, death:75, captaincy:35, fielding:75},
 {name:"Nicholas Pooran", country:"West Indies", overall:82, bat:75, power:90, anchor:35, keep:70, seam:5, spin:5, death:5, captaincy:35, fielding:65},
 {name:"Jason Holder", country:"West Indies", overall:80, bat:55, power:50, anchor:35, keep:5, seam:80, spin:15, death:70, captaincy:65, fielding:70},
 {name:"Wanindu Hasaranga", country:"Sri Lanka", overall:84, bat:45, power:50, anchor:20, keep:5, seam:10, spin:90, death:45, captaincy:50, fielding:65},
 {name:"Shakib Al Hasan", country:"Bangladesh", overall:85, bat:75, power:65, anchor:55, keep:5, seam:25, spin:85, death:35, captaincy:65, fielding:70},
 {name:"Rashid Khan", country:"Afghanistan", overall:91, bat:35, power:35, anchor:10, keep:5, seam:10, spin:96, death:65, captaincy:70, fielding:75},
 {name:"Sachin Tendulkar", country:"India (Legend)", overall:95, bat:98, power:75, anchor:95, keep:5, seam:15, spin:20, death:5, captaincy:60, fielding:65},
 {name:"Ricky Ponting", country:"Australia (Legend)", overall:92, bat:94, power:75, anchor:92, keep:5, seam:5, spin:5, death:5, captaincy:88, fielding:82},
 {name:"Brian Lara", country:"West Indies (Legend)", overall:93, bat:97, power:80, anchor:93, keep:5, seam:5, spin:5, death:5, captaincy:65, fielding:65},
 {name:"AB de Villiers", country:"South Africa (Legend)", overall:94, bat:92, power:97, anchor:70, keep:55, seam:5, spin:5, death:5, captaincy:60, fielding:88},
 {name:"Shane Warne", country:"Australia (Legend)", overall:90, bat:35, power:20, anchor:10, keep:5, seam:10, spin:98, death:30, captaincy:75, fielding:65},
 {name:"Wasim Akram", country:"Pakistan (Legend)", overall:91, bat:40, power:30, anchor:10, keep:5, seam:96, spin:5, death:90, captaincy:70, fielding:60},
 {name:"Kapil Dev", country:"India (Legend)", overall:88, bat:65, power:60, anchor:40, keep:5, seam:88, spin:15, death:65, captaincy:80, fielding:70},
 {name:"Adam Gilchrist", country:"Australia (Legend)", overall:90, bat:88, power:92, anchor:60, keep:95, seam:5, spin:5, death:5, captaincy:55, fielding:75},
 {name:"Lasith Malinga", country:"Sri Lanka (Legend)", overall:89, bat:15, power:10, anchor:5, keep:5, seam:88, spin:5, death:96, captaincy:45, fielding:55},
 {name:"Kieron Pollard", country:"West Indies", overall:85, bat:70, power:95, anchor:25, keep:5, seam:55, spin:5, death:45, captaincy:55, fielding:75},
 {name:"Bhuvneshwar Kumar", country:"India", overall:84, bat:30, power:15, anchor:10, keep:5, seam:85, spin:10, death:82, captaincy:40, fielding:65},
 {name:"Josh Inglis", country:"Australia", overall:82, bat:80, power:75, anchor:60, keep:85, seam:5, spin:5, death:5, captaincy:35, fielding:65},
 {name:"Shreyas Iyer", country:"India", overall:83, bat:82, power:78, anchor:65, keep:5, seam:5, spin:5, death:5, captaincy:66, fielding:70},
 {name:"Shane Watson", country:"Australia (Legend)", overall:85, bat:82, power:85, anchor:65, keep:5, seam:70, spin:5, death:40, captaincy:50, fielding:70},
 {name:"Suresh Raina", country:"India (Legend)", overall:85, bat:83, power:82, anchor:60, keep:5, seam:5, spin:20, death:5, captaincy:55, fielding:85},
 {name:"Muttiah Muralitharan", country:"Sri Lanka (Legend)", overall:93, bat:15, power:5, anchor:5, keep:5, seam:10, spin:99, death:35, captaincy:50, fielding:55},
 {name:"Dwayne Bravo", country:"West Indies", overall:84, bat:60, power:80, anchor:20, keep:5, seam:65, spin:10, death:80, captaincy:50, fielding:75},
 {name:"Matthew Hayden", country:"Australia (Legend)", overall:90, bat:92, power:85, anchor:85, keep:5, seam:5, spin:5, death:5, captaincy:50, fielding:65},
 {name:"Imran Tahir", country:"South Africa", overall:83, bat:15, power:5, anchor:5, keep:5, seam:10, spin:92, death:35, captaincy:40, fielding:60},
 {name:"Mohammed Siraj", country:"India", overall:85, bat:20, power:5, anchor:5, keep:5, seam:88, spin:5, death:75, captaincy:35, fielding:65},
 {name:"Faf du Plessis", country:"South Africa", overall:87, bat:86, power:78, anchor:82, keep:5, seam:5, spin:5, death:5, captaincy:80, fielding:78},
 {name:"Sunil Narine", country:"West Indies", overall:84, bat:55, power:70, anchor:20, keep:5, seam:10, spin:88, death:30, captaincy:35, fielding:70},
 {name:"Krunal Pandya", country:"India", overall:78, bat:60, power:65, anchor:35, keep:5, seam:15, spin:70, death:35, captaincy:45, fielding:70},
 {name:"Ruturaj Gaikwad", country:"India", overall:84, bat:85, power:75, anchor:82, keep:5, seam:5, spin:5, death:5, captaincy:66, fielding:68},
 {name:"Dale Steyn", country:"South Africa (Legend)", overall:92, bat:20, power:10, anchor:5, keep:5, seam:96, spin:5, death:85, captaincy:50, fielding:65},
 {name:"Cameron Green", country:"Australia", overall:84, bat:75, power:78, anchor:55, keep:5, seam:75, spin:5, death:45, captaincy:40, fielding:80},
 {name:"Matheesha Pathirana", country:"Sri Lanka", overall:85, bat:10, power:5, anchor:5, keep:5, seam:85, spin:5, death:90, captaincy:30, fielding:55},
 {name:"Gautam Gambhir", country:"India (Legend)", overall:86, bat:87, power:70, anchor:85, keep:5, seam:5, spin:5, death:5, captaincy:78, fielding:65},
 {name:"Jamie Overton", country:"England", overall:78, bat:55, power:60, anchor:25, keep:5, seam:82, spin:5, death:65, captaincy:35, fielding:70},
 {name:"Josh Hazlewood", country:"Australia", overall:88, bat:20, power:10, anchor:5, keep:5, seam:90, spin:5, death:82, captaincy:45, fielding:65},
 {name:"Mitchell Santner", country:"New Zealand", overall:81, bat:55, power:50, anchor:30, keep:5, seam:10, spin:82, death:35, captaincy:68, fielding:75},
 {name:"Romario Shepherd", country:"West Indies", overall:78, bat:60, power:80, anchor:20, keep:5, seam:70, spin:5, death:60, captaincy:30, fielding:75},
 {name:"Yuvraj Singh", country:"India (Legend)", overall:89, bat:85, power:92, anchor:55, keep:5, seam:30, spin:55, death:20, captaincy:60, fielding:80},
 {name:"Heinrich Klaasen", country:"South Africa", overall:87, bat:80, power:93, anchor:35, keep:82, seam:5, spin:5, death:5, captaincy:40, fielding:65},
 {name:"Lungi Ngidi", country:"South Africa", overall:82, bat:15, power:5, anchor:5, keep:5, seam:86, spin:5, death:78, captaincy:35, fielding:60},
 {name:"Finn Allen", country:"New Zealand", overall:80, bat:78, power:88, anchor:45, keep:5, seam:5, spin:5, death:5, captaincy:30, fielding:65},
 {name:"Tilak Varma", country:"India", overall:81, bat:80, power:75, anchor:60, keep:5, seam:5, spin:5, death:5, captaincy:35, fielding:70},
 {name:"Tim David", country:"Australia", overall:83, bat:65, power:96, anchor:20, keep:5, seam:5, spin:5, death:5, captaincy:30, fielding:65},
 {name:"Shivam Dube", country:"India", overall:80, bat:75, power:85, anchor:40, keep:5, seam:40, spin:5, death:20, captaincy:35, fielding:65},
 {name:"Dewald Brevis", country:"South Africa", overall:79, bat:75, power:88, anchor:35, keep:5, seam:5, spin:15, death:5, captaincy:30, fielding:65},
 {name:"Will Jacks", country:"England", overall:80, bat:78, power:80, anchor:55, keep:5, seam:20, spin:60, death:15, captaincy:35, fielding:72},
 {name:"Marcus Stoinis", country:"Australia", overall:82, bat:70, power:85, anchor:35, keep:5, seam:65, spin:5, death:55, captaincy:40, fielding:75},
 {name:"Glenn Phillips", country:"New Zealand", overall:83, bat:78, power:88, anchor:40, keep:70, seam:10, spin:20, death:5, captaincy:35, fielding:88},
 {name:"Ravichandran Ashwin", country:"India", overall:90, bat:55, power:40, anchor:30, keep:5, seam:15, spin:93, death:30, captaincy:60, fielding:65},
 {name:"Sam Curran", country:"England", overall:82, bat:65, power:70, anchor:35, keep:5, seam:78, spin:10, death:70, captaincy:40, fielding:70},
 {name:"Rahul Tripathi", country:"India", overall:76, bat:75, power:72, anchor:50, keep:5, seam:5, spin:5, death:5, captaincy:30, fielding:65},
 {name:"Vijay Shankar", country:"India", overall:74, bat:65, power:60, anchor:45, keep:5, seam:55, spin:15, death:35, captaincy:35, fielding:65},
 {name:"Deepak Hooda", country:"India", overall:76, bat:68, power:65, anchor:45, keep:5, seam:35, spin:45, death:20, captaincy:35, fielding:70},
 {name:"Nathan Lyon", country:"Australia", overall:85, bat:25, power:10, anchor:5, keep:5, seam:10, spin:90, death:30, captaincy:45, fielding:60},
 {name:"Matt Henry", country:"New Zealand", overall:83, bat:20, power:5, anchor:5, keep:5, seam:87, spin:5, death:72, captaincy:35, fielding:62},
 {name:"Yashasvi Jaiswal", country:"India", overall:85, bat:88, power:85, anchor:60, keep:5, seam:5, spin:15, death:5, captaincy:35, fielding:70},
 {name:"Arshdeep Singh", country:"India", overall:85, bat:15, power:5, anchor:5, keep:5, seam:88, spin:5, death:85, captaincy:30, fielding:65},
 {name:"Kuldeep Yadav", country:"India", overall:87, bat:25, power:10, anchor:5, keep:5, seam:10, spin:92, death:35, captaincy:35, fielding:60},
 {name:"Axar Patel", country:"India", overall:83, bat:60, power:55, anchor:35, keep:5, seam:10, spin:80, death:25, captaincy:40, fielding:70},
 {name:"Washington Sundar", country:"India", overall:81, bat:60, power:50, anchor:40, keep:5, seam:15, spin:78, death:20, captaincy:35, fielding:70},
 {name:"Nitish Kumar Reddy", country:"India", overall:79, bat:65, power:78, anchor:35, keep:5, seam:60, spin:10, death:45, captaincy:30, fielding:75},
 {name:"Sanju Samson", country:"India", overall:83, bat:82, power:88, anchor:40, keep:80, seam:5, spin:5, death:5, captaincy:45, fielding:68},
 {name:"Ishan Kishan", country:"India", overall:81, bat:80, power:85, anchor:45, keep:78, seam:5, spin:5, death:5, captaincy:30, fielding:65},
 {name:"Varun Chakravarthy", country:"India", overall:83, bat:10, power:5, anchor:5, keep:5, seam:10, spin:88, death:30, captaincy:30, fielding:55},
 {name:"Harshit Rana", country:"India", overall:78, bat:20, power:10, anchor:5, keep:5, seam:82, spin:5, death:72, captaincy:25, fielding:65},
 {name:"Ravi Bishnoi", country:"India", overall:82, bat:15, power:5, anchor:5, keep:5, seam:10, spin:87, death:35, captaincy:30, fielding:60},
 {name:"Prasidh Krishna", country:"India", overall:80, bat:15, power:5, anchor:5, keep:5, seam:85, spin:5, death:75, captaincy:30, fielding:62},
 {name:"Mitchell Marsh", country:"Australia", overall:84, bat:78, power:88, anchor:40, keep:5, seam:60, spin:5, death:35, captaincy:65, fielding:75},
 {name:"Nathan Ellis", country:"Australia", overall:81, bat:15, power:5, anchor:5, keep:5, seam:82, spin:5, death:85, captaincy:30, fielding:65},
 {name:"Spencer Johnson", country:"Australia", overall:79, bat:15, power:5, anchor:5, keep:5, seam:85, spin:5, death:78, captaincy:25, fielding:60},
 {name:"Harry Brook", country:"England", overall:87, bat:88, power:90, anchor:55, keep:5, seam:5, spin:5, death:5, captaincy:55, fielding:75},
 {name:"Phil Salt", country:"England", overall:85, bat:85, power:92, anchor:35, keep:75, seam:5, spin:5, death:5, captaincy:30, fielding:70},
 {name:"Liam Livingstone", country:"England", overall:82, bat:72, power:93, anchor:30, keep:5, seam:15, spin:55, death:25, captaincy:40, fielding:72},
 {name:"Adil Rashid", country:"England", overall:86, bat:25, power:10, anchor:5, keep:5, seam:10, spin:90, death:40, captaincy:45, fielding:60},
 {name:"Abrar Ahmed", country:"Pakistan", overall:81, bat:15, power:5, anchor:5, keep:5, seam:10, spin:85, death:30, captaincy:30, fielding:55},
 {name:"Marco Jansen", country:"South Africa", overall:83, bat:55, power:60, anchor:25, keep:5, seam:85, spin:5, death:65, captaincy:35, fielding:70},
 {name:"Tristan Stubbs", country:"South Africa", overall:82, bat:78, power:85, anchor:40, keep:5, seam:5, spin:5, death:5, captaincy:35, fielding:78},
 {name:"Ryan Rickelton", country:"South Africa", overall:79, bat:78, power:70, anchor:70, keep:75, seam:5, spin:5, death:5, captaincy:30, fielding:65},
 {name:"Gerald Coetzee", country:"South Africa", overall:81, bat:20, power:10, anchor:5, keep:5, seam:88, spin:5, death:80, captaincy:30, fielding:65},
 {name:"Keshav Maharaj", country:"South Africa", overall:83, bat:35, power:20, anchor:15, keep:5, seam:10, spin:88, death:35, captaincy:60, fielding:65},
 {name:"Rachin Ravindra", country:"New Zealand", overall:85, bat:82, power:75, anchor:70, keep:5, seam:10, spin:70, death:20, captaincy:40, fielding:75},
 {name:"Lockie Ferguson", country:"New Zealand", overall:84, bat:15, power:5, anchor:5, keep:5, seam:90, spin:5, death:85, captaincy:30, fielding:60},
 {name:"Daryl Mitchell", country:"New Zealand", overall:84, bat:83, power:78, anchor:80, keep:5, seam:45, spin:5, death:20, captaincy:40, fielding:75},
 {name:"Michael Bracewell", country:"New Zealand", overall:79, bat:65, power:60, anchor:45, keep:5, seam:10, spin:75, death:20, captaincy:35, fielding:70},
 {name:"Rahmanullah Gurbaz", country:"Afghanistan", overall:80, bat:80, power:85, anchor:40, keep:72, seam:5, spin:5, death:5, captaincy:30, fielding:65},
 {name:"Noor Ahmad", country:"Afghanistan", overall:83, bat:15, power:5, anchor:5, keep:5, seam:10, spin:89, death:35, captaincy:25, fielding:58},
 {name:"Fazalhaq Farooqi", country:"Afghanistan", overall:82, bat:15, power:5, anchor:5, keep:5, seam:87, spin:5, death:70, captaincy:30, fielding:60},
 {name:"Mohammad Nabi", country:"Afghanistan", overall:81, bat:60, power:60, anchor:40, keep:5, seam:15, spin:78, death:30, captaincy:65, fielding:70},
 {name:"Kusal Mendis", country:"Sri Lanka", overall:83, bat:83, power:82, anchor:55, keep:75, seam:5, spin:5, death:5, captaincy:45, fielding:65},
 {name:"Pathum Nissanka", country:"Sri Lanka", overall:81, bat:82, power:70, anchor:78, keep:5, seam:5, spin:5, death:5, captaincy:35, fielding:65},
 {name:"Maheesh Theekshana", country:"Sri Lanka", overall:82, bat:15, power:5, anchor:5, keep:5, seam:10, spin:86, death:30, captaincy:30, fielding:58},
 {name:"Mustafizur Rahman", country:"Bangladesh", overall:84, bat:15, power:5, anchor:5, keep:5, seam:85, spin:5, death:90, captaincy:30, fielding:60},
 {name:"Sikandar Raza", country:"Zimbabwe", overall:79, bat:70, power:72, anchor:45, keep:5, seam:15, spin:75, death:25, captaincy:60, fielding:70},
 {name:"Blessing Muzarabani", country:"Zimbabwe", overall:76, bat:15, power:5, anchor:5, keep:5, seam:84, spin:5, death:70, captaincy:25, fielding:58},
 {name:"Spiderman", country:"Wildcard", overall:75, bat:40, power:60, anchor:30, keep:20, seam:30, spin:30, death:30, captaincy:20, fielding:99},
 {name:"Batman", country:"Wildcard", overall:78, bat:45, power:55, anchor:60, keep:20, seam:20, spin:20, death:20, captaincy:85, fielding:80},
 {name:"Preity Zinta", country:"Wildcard", overall:55, bat:30, power:25, anchor:20, keep:10, seam:5, spin:5, death:5, captaincy:70, fielding:30},
 {name:"Salman Khan", country:"Wildcard", overall:55, bat:35, power:50, anchor:20, keep:10, seam:10, spin:10, death:10, captaincy:40, fielding:35},
];

let PLAYERS = DEFAULT_POOL.map(p=>({...p}));

/* ================= PERSISTENT CUSTOM POOL (localStorage) ================= */
const POOL_STORAGE_KEY = 'draftxi_playerpool_v1';

function loadStoredPool(){
  try{
    const raw = localStorage.getItem(POOL_STORAGE_KEY);
    if(!raw) return null;
    const parsed = JSON.parse(raw);
    if(Array.isArray(parsed) && parsed.length >= 2 && parsed.every(p=>p && typeof p.name==='string')){
      return parsed;
    }
    return null;
  }catch(e){
    console.warn('Could not read saved player pool:', e);
    return null;
  }
}
function savePoolToStorage(pool){
  try{
    localStorage.setItem(POOL_STORAGE_KEY, JSON.stringify(pool));
  }catch(e){
    console.warn('Could not save player pool:', e);
    alert("Couldn't save your custom pool to this browser's storage, but it will still work for the rest of this session.");
  }
}

const storedPool = loadStoredPool();
if(storedPool) PLAYERS = storedPool;

/* ================= ROLE MATCHING ================= */
const ROLE_RULES = [
  {keys:["captain","skipper"], w:{captaincy:.5, bat:.3, anchor:.2}},
  {keys:["keeper","wicket"], w:{keep:.7, bat:.2, fielding:.1}},
  {keys:["death"], w:{death:.6, seam:.3, fielding:.1}},
  {keys:["new ball","new-ball","opening bowl","opener bowl","powerplay bowl","fast","pace","medium pace","seamer","seam bowl"], w:{seam:.65, death:.2, fielding:.15}},
  {keys:["spin","spinner","leg break","off break","leggie"], w:{spin:.7, fielding:.2, captaincy:.1}},
  {keys:["all-round","allround","all round"], w:{bat:.3, seam:.2, spin:.2, power:.2, fielding:.1}},
  {keys:["finish"], w:{power:.6, bat:.2, fielding:.2}},
  {keys:["open"], w:{bat:.5, anchor:.3, power:.2}},
  {keys:["anchor","middle"], w:{anchor:.5, bat:.3, fielding:.2}},
  {keys:["field"], w:{fielding:.7, power:.2, bat:.1}},
  {keys:["bowl"], w:{seam:.4, spin:.3, death:.2, fielding:.1}},
];
const DEFAULT_W = {bat:1/9,power:1/9,anchor:1/9,keep:1/9,seam:1/9,spin:1/9,death:1/9,captaincy:1/9,fielding:1/9};

function weightsFor(slotName){
  const s = slotName.toLowerCase();
  for(const rule of ROLE_RULES){
    if(rule.keys.some(k=>s.includes(k))) return rule.w;
  }
  return DEFAULT_W;
}
function suitability(player, slotName){
  const w = weightsFor(slotName);
  let score = 0, wsum=0;
  for(const k in w){ score += (player[k]||0) * w[k]; wsum += w[k]; }
  return Math.round(score / wsum);
}

/* ================= THEME TOGGLE ================= */
document.getElementById('themeToggle').addEventListener('click', ()=>{
  document.body.classList.toggle('theme-dark');
});

/* ================= GAME / MODE STATE ================= */
let state = null;              // current match's draft state
let gameMode = 'quick';        // 'quick' | 'tournament'
let tournamentNames = [];
let tournamentTotals = {};
let currentMatchIndex = 1;
const TOTAL_MATCHES = 3;
const DEFAULT_SLOTS = ["Captain","Opening Batsman","Finisher","Spinner","Death Bowler"];
let lastUsedSlots = [...DEFAULT_SLOTS];
const MIN_SLOTS = 3, MAX_SLOTS = 11;
const ROLE_PRESETS = ["Captain","Opening Batsman","Anchor / Middle Order","Finisher","Spinner","Seamer","Death Bowler","Wicketkeeper","All-Rounder","Fielder"];
const WILDCARD_CHANCE = 0.15;   // rare-draw odds per player per round
const WILDCARD_BONUS = 0.20;    // +20% contribution boost when placed

function isWildcard(player){
  return !!player && (player.country||'').trim().toLowerCase() === 'wildcard';
}

function el(html){ const t=document.createElement('template'); t.innerHTML=html.trim(); return t.content.firstChild; }

/* ---------- Slot Editor (custom role slot creation) ----------
   Lets the user add/remove role slots (3-11) and quick-add common
   role presets like Spinner / Anchor-Middle Order via chips.
   Number of rounds in a match is always driven off slots.length. */
function createSlotEditor({fieldsEl, chipsEl, addBtnEl, noteEl}, initialSlots){
  let slots = [...initialSlots];

  function renderChips(){
    chipsEl.innerHTML = '';
    ROLE_PRESETS.forEach(name=>{
      const atMax = slots.length >= MAX_SLOTS;
      const chip = el(`<button type="button" class="role-chip">+ ${name}</button>`);
      chip.disabled = atMax;
      chip.addEventListener('click', ()=>{
        if(slots.length >= MAX_SLOTS) return;
        slots.push(name);
        renderAll();
      });
      chipsEl.appendChild(chip);
    });
  }

  function renderRows(){
    fieldsEl.innerHTML = '';
    slots.forEach((val, i)=>{
      const row = el(`<div class="slot-editor-row">
        <div class="slot-num">${i+1}</div>
        <input type="text" class="sname" value="${val}">
        <button type="button" class="slot-remove-btn" title="Remove this slot">&times;</button>
      </div>`);
      const input = row.querySelector('.sname');
      input.addEventListener('input', ()=>{ slots[i] = input.value; });
      const rmBtn = row.querySelector('.slot-remove-btn');
      rmBtn.disabled = slots.length <= MIN_SLOTS;
      rmBtn.addEventListener('click', ()=>{
        if(slots.length <= MIN_SLOTS) return;
        slots.splice(i,1);
        renderAll();
      });
      fieldsEl.appendChild(row);
    });
  }

  function renderNote(){
    noteEl.textContent = `${slots.length} slot${slots.length===1?'':'s'} → ${slots.length} round${slots.length===1?'':'s'} this match (min ${MIN_SLOTS}, max ${MAX_SLOTS})`;
  }

  function renderAll(){
    renderRows();
    renderChips();
    renderNote();
    addBtnEl.disabled = slots.length >= MAX_SLOTS;
  }

  addBtnEl.addEventListener('click', ()=>{
    if(slots.length >= MAX_SLOTS) return;
    slots.push(`Custom Role ${slots.length+1}`);
    renderAll();
  });

  renderAll();

  return {
    getSlots: ()=> slots.map((s,i)=> (s||'').trim() || `Slot ${i+1}`),
    setSlots: (arr)=>{ slots = [...arr]; renderAll(); }
  };
}

let quickSlotEditor = null;
let matchSlotEditor = null;

/* ---------- Setup UI ---------- */
const numPlayersInput = document.getElementById('numPlayers');
const nameFieldsDiv = document.getElementById('nameFields');
const quickSlotsWrap = document.getElementById('quickSlotsWrap');
const modeQuickBtn = document.getElementById('modeQuickBtn');
const modeTourneyBtn = document.getElementById('modeTourneyBtn');
const startBtn = document.getElementById('startBtn');

modeQuickBtn.addEventListener('click', ()=>{
  gameMode = 'quick';
  modeQuickBtn.classList.add('active');
  modeTourneyBtn.classList.remove('active');
  quickSlotsWrap.classList.remove('hidden');
  startBtn.textContent = 'Start Match';
});
modeTourneyBtn.addEventListener('click', ()=>{
  gameMode = 'tournament';
  modeTourneyBtn.classList.add('active');
  modeQuickBtn.classList.remove('active');
  quickSlotsWrap.classList.add('hidden');
  startBtn.textContent = 'Start Tournament';
});

function renderNameFields(){
  const n = parseInt(numPlayersInput.value)||3;
  nameFieldsDiv.innerHTML = '';
  for(let i=0;i<n;i++){
    const f = el(`<div class="field"><label>Player ${i+1} name</label><input type="text" class="pname" value="Player ${i+1}"></div>`);
    nameFieldsDiv.appendChild(f);
  }
}
numPlayersInput.addEventListener('input', renderNameFields);
renderNameFields();
quickSlotEditor = createSlotEditor({
  fieldsEl: document.getElementById('slotFields'),
  chipsEl: document.getElementById('slotChips'),
  addBtnEl: document.getElementById('addSlotBtn'),
  noteEl: document.getElementById('slotCountNote')
}, DEFAULT_SLOTS);

/* ---------- Start (Quick or Tournament) ---------- */
startBtn.addEventListener('click', ()=>{
  const n = Math.max(2, Math.min(8, parseInt(numPlayersInput.value)||3));
  const names = Array.from(document.querySelectorAll('.pname')).map((e,i)=> e.value.trim() || `Player ${i+1}`).slice(0,n);

  if(gameMode === 'quick'){
    const slots = quickSlotEditor.getSlots();
    if(n * slots.length > PLAYERS.length){
      alert(`Too many players for the current cricketer pool (need ${n * slots.length} cards for ${slots.length} slots) — add more in Customize Players, remove a slot, or choose fewer participants.`);
      return;
    }
    document.getElementById('setupPanel').classList.add('hidden');
    currentMatchIndex = null;
    startMatch(names, slots);
  } else {
    document.getElementById('setupPanel').classList.add('hidden');
    tournamentNames = names;
    tournamentTotals = {};
    names.forEach(nm=> tournamentTotals[nm]=0);
    currentMatchIndex = 1;
    lastUsedSlots = [...DEFAULT_SLOTS];
    showMatchSetup();
  }
});

function showMatchSetup(){
  document.getElementById('gamePanel').classList.add('hidden');
  document.getElementById('resultsPanel').classList.add('hidden');
  const panel = document.getElementById('matchSetupPanel');
  panel.classList.remove('hidden');
  const label = currentMatchIndex === TOTAL_MATCHES ? `Match ${currentMatchIndex} of ${TOTAL_MATCHES} — THE FINAL — Define Roles` : `Match ${currentMatchIndex} of ${TOTAL_MATCHES} — Define Roles`;
  document.getElementById('matchSetupTitle').textContent = label;
  if(matchSlotEditor){
    matchSlotEditor.setSlots(lastUsedSlots);
  } else {
    matchSlotEditor = createSlotEditor({
      fieldsEl: document.getElementById('matchSlotFields'),
      chipsEl: document.getElementById('matchSlotChips'),
      addBtnEl: document.getElementById('addMatchSlotBtn'),
      noteEl: document.getElementById('matchSlotCountNote')
    }, lastUsedSlots);
  }
  renderMatchStrip();
}
document.getElementById('beginMatchBtn').addEventListener('click', ()=>{
  const slots = matchSlotEditor.getSlots();
  if(tournamentNames.length * slots.length > PLAYERS.length){
    alert(`Too many players for the current cricketer pool (need ${tournamentNames.length * slots.length} cards for ${slots.length} slots) — add more in Customize Players or remove a slot.`);
    return;
  }
  lastUsedSlots = slots;
  document.getElementById('matchSetupPanel').classList.add('hidden');
  startMatch(tournamentNames, slots);
});

function renderMatchStrip(){
  const strip = document.getElementById('matchStrip');
  strip.innerHTML = '';
  if(gameMode !== 'tournament'){ return; }
  for(let i=1;i<=TOTAL_MATCHES;i++){
    const label = i===TOTAL_MATCHES ? 'FINAL' : `Match ${i}`;
    const cls = i < currentMatchIndex ? 'done' : (i===currentMatchIndex ? 'active' : '');
    strip.appendChild(el(`<div class="match-pill ${cls}">${label}</div>`));
  }
}

function startMatch(names, slots){
  const deck = PLAYERS.filter(p=>!isWildcard(p)).sort(()=>Math.random()-0.5);
  const wildcardBench = PLAYERS.filter(p=>isWildcard(p)).sort(()=>Math.random()-0.5);
  state = {
    slots, round:1, maxRounds: slots.length, deck, wildcardBench,
    players: names.map(name=>({
      name, board: Object.fromEntries(slots.map(s=>[s,null])), currentPick:null, placedThisRound:false
    })),
    selected:null
  };
  document.getElementById('gamePanel').classList.remove('hidden');
  dealRound();
  renderRoundStrip();
  renderMatchStrip();
}

function renderRoundStrip(){
  const strip = document.getElementById('roundStrip');
  strip.innerHTML = '';
  for(let i=1;i<=state.maxRounds;i++){
    const cls = i < state.round ? 'done' : (i===state.round ? 'active' : '');
    strip.appendChild(el(`<div class="round-dot ${cls}">${i}</div>`));
  }
}

/* ---------- Dealing ---------- */
function dealRound(){
  state.players.forEach(p=>{
    const bench = state.wildcardBench;
    let pick;
    if(bench && bench.length && Math.random() < WILDCARD_CHANCE){
      pick = bench.pop();
    } else if(state.deck.length){
      pick = state.deck.pop();
    } else if(bench && bench.length){
      pick = bench.pop();
    }
    p.currentPick = pick;
    p.placedThisRound = false;
  });
  document.getElementById('roundNum').textContent = state.round;
  document.getElementById('roundMax').textContent = state.maxRounds;
  document.getElementById('nextBtn').disabled = true;
  document.getElementById('resultBtn').classList.add('hidden');
  document.getElementById('nextBtn').classList.remove('hidden');
  document.getElementById('roundMsg').textContent = '';
  state.selected = null;
  renderPicks();
  renderBoards();
}

function renderPicks(){
  const row = document.getElementById('picksRow');
  row.innerHTML = '';
  state.players.forEach((p, idx)=>{
    const placed = p.placedThisRound;
    const wc = isWildcard(p.currentPick);
    const card = el(`<div class="pick-card">
        <div class="pick-owner">${p.name}'s pick</div>
        <div class="pick-cricketer ${placed?'placed':''} ${wc?'wildcard':''}" draggable="${!placed}" data-idx="${idx}">
          <div class="pc-name">${p.currentPick.name}${wc?'<span class="wc-badge">★ RARE</span>':''}</div>
          <div class="pc-country">${p.currentPick.country}</div>
          <div class="pc-hint">${placed ? 'Placed ✓' : (wc ? 'Wildcard! +20% squad contribution wherever placed.' : 'Drag onto your board, or tap then tap a slot')}</div>
        </div>
      </div>`);
    const cricketerDiv = card.querySelector('.pick-cricketer');
    if(!placed){
      cricketerDiv.addEventListener('dragstart', e=>{ e.dataTransfer.setData('text/plain', String(idx)); });
      cricketerDiv.addEventListener('click', ()=>{
        document.querySelectorAll('.pick-cricketer').forEach(c=>c.classList.remove('selected'));
        if(state.selected && state.selected.playerIdx===idx){ state.selected = null; }
        else { state.selected = {playerIdx: idx}; cricketerDiv.classList.add('selected'); }
      });
    }
    row.appendChild(card);
  });
}

function renderBoards(){
  const grid = document.getElementById('boardsGrid');
  grid.innerHTML = '';
  state.players.forEach((p, idx)=>{
    const filledCount = Object.values(p.board).filter(v=>v).length;
    const board = el(`<div class="board"><h3>${p.name} <span class="tag">${filledCount}/${state.slots.length}</span></h3><div class="slots"></div></div>`);
    const slotsDiv = board.querySelector('.slots');
    state.slots.forEach(slotName=>{
      const val = p.board[slotName];
      const slotEl = el(`<div class="slot ${val?'filled':''}" data-player="${idx}" data-slot="${slotName}">
        <div class="slot-label">${slotName}</div>
        <div class="slot-value ${val?'':'empty'}">${val ? val.name : '— empty —'}</div>
      </div>`);
      slotEl.addEventListener('dragover', e=>{ if(!val){ e.preventDefault(); slotEl.classList.add('dragover'); }});
      slotEl.addEventListener('dragleave', ()=> slotEl.classList.remove('dragover'));
      slotEl.addEventListener('drop', e=>{
        e.preventDefault(); slotEl.classList.remove('dragover');
        const fromIdx = parseInt(e.dataTransfer.getData('text/plain'));
        attemptPlace(fromIdx, idx, slotName);
      });
      slotEl.addEventListener('click', ()=>{
        if(val) return;
        if(state.selected){ attemptPlace(state.selected.playerIdx, idx, slotName); }
      });
      slotsDiv.appendChild(slotEl);
    });
    grid.appendChild(board);
  });
}

function attemptPlace(fromIdx, targetPlayerIdx, slotName){
  if(fromIdx !== targetPlayerIdx){ flashMsg("You can only place a pick onto your own board."); return; }
  const player = state.players[fromIdx];
  if(player.placedThisRound){ flashMsg(`${player.name} has already placed this round's pick.`); return; }
  if(player.board[slotName]){ flashMsg("That slot is already filled."); return; }
  player.board[slotName] = player.currentPick;
  player.placedThisRound = true;
  state.selected = null;
  renderPicks();
  renderBoards();
  checkRoundComplete();
}

function flashMsg(text){
  const m = document.getElementById('roundMsg');
  m.textContent = text; m.style.color = 'var(--alert)';
  setTimeout(()=>{ if(m.textContent===text){ m.textContent=''; m.style.color=''; } }, 2200);
}

function checkRoundComplete(){
  const allDone = state.players.every(p=>p.placedThisRound);
  if(allDone){
    if(state.round === state.maxRounds){
      document.getElementById('nextBtn').classList.add('hidden');
      document.getElementById('resultBtn').classList.remove('hidden');
      document.getElementById('roundMsg').textContent = "All slots filled — ready for the result!";
      document.getElementById('roundMsg').style.color = 'var(--accent-dim)';
    } else {
      document.getElementById('nextBtn').disabled = false;
      document.getElementById('roundMsg').textContent = "Everyone's placed — click Next Round.";
      document.getElementById('roundMsg').style.color = 'var(--accent-dim)';
    }
  }
}

document.getElementById('nextBtn').addEventListener('click', ()=>{
  state.round += 1;
  renderRoundStrip();
  dealRound();
});

/* ---------- Results ---------- */
document.getElementById('resultBtn').addEventListener('click', ()=> computeResults());

function computeMatchResults(){
  const results = state.players.map(p=>{
    const rows = state.slots.map(slotName=>{
      const c = p.board[slotName];
      const suit = suitability(c, slotName);
      let contribution = Math.round(c.overall * suit / 100);
      const wc = isWildcard(c);
      if(wc){ contribution = Math.round(contribution * (1 + WILDCARD_BONUS)); }
      return {slot: slotName, player: c.name, country: c.country, overall: c.overall, suit, contribution, wildcard: wc};
    });
    const skillScore = rows.reduce((s,r)=>s+r.contribution,0) / rows.length;
    const luck = Math.random()*100;
    const final = skillScore*0.95 + luck*0.05;
    return {name:p.name, rows, skillScore, luck, final};
  });
  results.sort((a,b)=>b.final-a.final);
  return results;
}

function buildLeaderboardHTML(results, animate){
  const wrap = el(`<div></div>`);
  results.forEach((r,i)=>{
    const isWinner = i===0;
    const row = el(`<div class="leader-row ${isWinner?'winner':''}">
      <div class="leader-rank">#${i+1}</div>
      <div style="flex:1">
        <div class="leader-name">${r.name} ${isWinner?'<span class="crown">🏆</span>':''}</div>
        <div class="score-summary-line">Skill ${r.skillScore.toFixed(1)} × 95% + Luck ${r.luck.toFixed(1)} × 5%</div>
        <div class="toggle-link">View squad breakdown</div>
        <div class="breakdown"><table>
          <tr><th>Slot</th><th>Player</th><th>Role fit</th><th>Contribution</th></tr>
          ${r.rows.map(row=>`<tr><td>${row.slot}</td><td>${row.player}${row.wildcard?' <span class="wc-badge" style="font-size:8px;">★</span>':''}</td><td>${row.suit}%</td><td class="${row.wildcard?'contribution-boost':''}">${row.contribution}${row.wildcard?' (+20%)':''}</td></tr>`).join('')}
        </table></div>
      </div>
      <div class="leader-score">0.0</div>
    </div>`);
    const toggle = row.querySelector('.toggle-link');
    const brk = row.querySelector('.breakdown');
    toggle.addEventListener('click', ()=>{
      brk.classList.toggle('show');
      toggle.textContent = brk.classList.contains('show') ? 'Hide squad breakdown' : 'View squad breakdown';
    });
    wrap.appendChild(row);
    const scoreEl = row.querySelector('.leader-score');
    if(animate){
      let cur = 0; const target = r.final; const step = Math.max(target/24, 0.1);
      const iv = setInterval(()=>{ cur += step; if(cur>=target){ cur=target; clearInterval(iv);} scoreEl.textContent = cur.toFixed(1); }, 16);
    } else {
      scoreEl.textContent = r.final.toFixed(1);
    }
  });
  return wrap;
}

function computeResults(){
  const results = computeMatchResults();
  document.getElementById('gamePanel').classList.add('hidden');
  const rp = document.getElementById('resultsPanel');
  rp.classList.remove('hidden');
  const content = document.getElementById('resultsContent');
  content.innerHTML = '';

  if(gameMode === 'quick'){
    content.appendChild(el(`<h2>Match Result</h2>`));
    content.appendChild(el(`<div class="sub">Score = 95% squad skill (rating × role fit) + 5% match-day luck. Wildcards (★) add a +20% contribution boost.</div>`));
    content.appendChild(buildLeaderboardHTML(results, true));
    const actions = el(`<div class="actions"><button class="btn-ghost" id="restartBtn">New Match</button></div>`);
    content.appendChild(actions);
    document.getElementById('restartBtn').addEventListener('click', resetToSetup);
    return;
  }

  // tournament mode
  results.forEach(r=> tournamentTotals[r.name] = (tournamentTotals[r.name]||0) + r.final);

  const isFinal = currentMatchIndex === TOTAL_MATCHES;
  content.appendChild(el(`<h2>${isFinal ? 'The Final — Result' : `Match ${currentMatchIndex} Result`}</h2>`));
  content.appendChild(el(`<div class="sub">Score = 95% squad skill (rating × role fit) + 5% match-day luck. Wildcards (★) add a +20% contribution boost.</div>`));
  content.appendChild(buildLeaderboardHTML(results, true));

  // standings so far
  const standingsEntries = Object.entries(tournamentTotals).sort((a,b)=>b[1]-a[1]);
  const divider = el(`<div class="section-divider"><h3>${isFinal ? '🏆 Tournament Standings — Final Totals' : 'Tournament Standings So Far'}</h3></div>`);
  content.appendChild(divider);

  if(isFinal){
    const championName = standingsEntries[0][0];
    content.appendChild(el(`<div class="champion-banner"><div>🏆 TOURNAMENT CHAMPION 🏆</div><div class="cname">${championName}</div></div>`));
  }

  const standingsWrap = el(`<div></div>`);
  standingsEntries.forEach(([name, total], i)=>{
    const isChamp = isFinal && i===0;
    const row = el(`<div class="leader-row ${isChamp?'winner':''}">
      <div class="leader-rank">#${i+1}</div>
      <div class="leader-name" style="flex:1">${name} ${isChamp?'<span class="crown">🏆</span>':''}</div>
      <div class="leader-score">${total.toFixed(1)}</div>
    </div>`);
    standingsWrap.appendChild(row);
  });
  content.appendChild(standingsWrap);

  const actions = el(`<div class="actions"></div>`);
  if(!isFinal){
    const btn = el(`<button class="btn-primary" id="continueBtn">Continue to ${currentMatchIndex+1===TOTAL_MATCHES? 'The Final' : 'Match '+(currentMatchIndex+1)}</button>`);
    actions.appendChild(btn);
    content.appendChild(actions);
    btn.addEventListener('click', ()=>{ currentMatchIndex += 1; showMatchSetup(); });
  } else {
    const btn = el(`<button class="btn-ghost" id="newTourneyBtn">New Tournament</button>`);
    actions.appendChild(btn);
    content.appendChild(actions);
    btn.addEventListener('click', resetToSetup);
  }
}

function resetToSetup(){
  document.getElementById('resultsPanel').classList.add('hidden');
  document.getElementById('matchSetupPanel').classList.add('hidden');
  document.getElementById('setupPanel').classList.remove('hidden');
  document.getElementById('roundStrip').innerHTML = '';
  document.getElementById('matchStrip').innerHTML = '';
  state = null;
  tournamentNames = [];
  tournamentTotals = {};
  currentMatchIndex = 1;
}

/* ================= CUSTOMIZE MODAL ================= */
const modalOverlay = document.getElementById('modalOverlay');
const rosterBody = document.getElementById('rosterBody');

function openModal(){ renderRosterTable(PLAYERS); modalOverlay.classList.remove('hidden'); }
function closeModal(){ modalOverlay.classList.add('hidden'); }
function renderRosterTable(list){ rosterBody.innerHTML=''; list.forEach((p,idx)=> rosterBody.appendChild(makeRosterRow(p, idx))); }
function makeRosterRow(p, idx){
  const tr = el(`<tr data-idx="${idx}">
    <td><input type="text" class="r-name" value="${p.name||''}"></td>
    <td><input type="text" class="r-country" value="${p.country||''}"></td>
    <td><input type="number" class="r-overall" min="1" max="100" value="${p.overall??70}"></td>
    <td><input type="number" class="r-bat" min="1" max="100" value="${p.bat??50}"></td>
    <td><input type="number" class="r-power" min="1" max="100" value="${p.power??50}"></td>
    <td><input type="number" class="r-anchor" min="1" max="100" value="${p.anchor??50}"></td>
    <td><input type="number" class="r-keep" min="1" max="100" value="${p.keep??5}"></td>
    <td><input type="number" class="r-seam" min="1" max="100" value="${p.seam??5}"></td>
    <td><input type="number" class="r-spin" min="1" max="100" value="${p.spin??5}"></td>
    <td><input type="number" class="r-death" min="1" max="100" value="${p.death??5}"></td>
    <td><input type="number" class="r-captaincy" min="1" max="100" value="${p.captaincy??40}"></td>
    <td><input type="number" class="r-fielding" min="1" max="100" value="${p.fielding??50}"></td>
    <td><button class="rm-row-btn" title="Remove player">&times;</button></td>
  </tr>`);
  tr.querySelector('.rm-row-btn').addEventListener('click', ()=> tr.remove());
  return tr;
}
document.getElementById('customizeBtn').addEventListener('click', openModal);
document.getElementById('modalCloseX').addEventListener('click', closeModal);
document.getElementById('cancelRosterBtn').addEventListener('click', closeModal);
modalOverlay.addEventListener('click', (e)=>{ if(e.target===modalOverlay) closeModal(); });
document.getElementById('addPlayerBtn').addEventListener('click', ()=>{
  const blank = {name:"", country:"", overall:70, bat:50, power:50, anchor:50, keep:5, seam:5, spin:5, death:5, captaincy:40, fielding:50};
  const tr = makeRosterRow(blank, rosterBody.children.length);
  rosterBody.appendChild(tr);
  tr.querySelector('.r-name').focus();
});
document.getElementById('saveRosterBtn').addEventListener('click', ()=>{
  const rows = Array.from(rosterBody.querySelectorAll('tr'));
  const updated = [];
  for(const row of rows){
    const name = row.querySelector('.r-name').value.trim();
    if(!name) continue;
    updated.push({
      name, country: row.querySelector('.r-country').value.trim() || "Unknown",
      overall: clampNum(row.querySelector('.r-overall').value, 70),
      bat: clampNum(row.querySelector('.r-bat').value, 50),
      power: clampNum(row.querySelector('.r-power').value, 50),
      anchor: clampNum(row.querySelector('.r-anchor').value, 50),
      keep: clampNum(row.querySelector('.r-keep').value, 5),
      seam: clampNum(row.querySelector('.r-seam').value, 5),
      spin: clampNum(row.querySelector('.r-spin').value, 5),
      death: clampNum(row.querySelector('.r-death').value, 5),
      captaincy: clampNum(row.querySelector('.r-captaincy').value, 40),
      fielding: clampNum(row.querySelector('.r-fielding').value, 50),
    });
  }
  if(updated.length < 2){ alert("Keep at least 2 players in the pool."); return; }
  PLAYERS = updated;
  savePoolToStorage(PLAYERS);
  closeModal();
});
document.getElementById('resetPoolBtn').addEventListener('click', ()=>{
  const ok = confirm("Reset the player pool back to the default players? This clears any ratings, additions, or removals you've saved, and cannot be undone.");
  if(!ok) return;
  PLAYERS = DEFAULT_POOL.map(p=>({...p}));
  try{ localStorage.removeItem(POOL_STORAGE_KEY); }catch(e){}
  renderRosterTable(PLAYERS);
});
function clampNum(v, fallback){ let n = parseInt(v); if(isNaN(n)) n = fallback; return Math.max(1, Math.min(100, n)); }
