"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type Lang = "en" | "ms";

const STORAGE_KEY = "trackwheels-language";

/** English source string -> Bahasa Melayu. Missing keys fall back to English. */
const TRANSLATIONS: Record<string, string> = {
  // Navigation & shell
  "Skip to main content": "Lompat ke kandungan utama",
  "Central General Hospital": "Hospital Umum Pusat",
  "Main campus · Demo facility": "Kampus utama · Kemudahan demo",
  "Hospital intelligence": "Inteligensi hospital",
  Workspace: "Ruang kerja",
  "Intelligence & coordination": "Inteligensi & penyelarasan",
  Overview: "Gambaran keseluruhan",
  "Live facility map": "Peta kemudahan langsung",
  "Inventory & assets": "Inventori & aset",
  "AI recommendations": "Cadangan AI",
  "Workforce tasks": "Tugas tenaga kerja",
  "Porter workspace": "Ruang kerja porter",
  "Workspace tools": "Alat ruang kerja",
  Appearance: "Rupa",
  "Quick guide": "Panduan pantas",
  "Ultra5G network": "Rangkaian Ultra5G",
  "RFID readers": "Pembaca RFID",
  "Connected to the operations engine": "Disambungkan ke enjin operasi",
  "7 reader locations": "7 lokasi pembaca",
  "Simulated feed": "Suapan simulasi",
  "AINXT 2026 · Demo workspace": "AINXT 2026 · Ruang kerja demo",
  "Open navigation": "Buka navigasi",
  "Close navigation": "Tutup navigasi",
  "Search workspace...": "Cari ruang kerja...",
  "Live sync": "Segerak langsung",
  Paused: "Dijeda",
  "Operations lead": "Ketua operasi",
  "Hospital workspace": "Ruang kerja hospital",
  Notifications: "Pemberitahuan",
  "require attention": "memerlukan perhatian",
  "Ward B simulation": "Simulasi Wad B",
  Baseline: "Asas",
  Predict: "Ramalan",
  Dispatch: "Penghantaran",
  Transfer: "Pemindahan",
  Prevent: "Pencegahan",
  "Guided demo": "Demo berpandu",
  "Demo running…": "Demo sedang berjalan…",
  "Simulate patient surge": "Simulasi lonjakan pesakit",
  "Dispatch transfer": "Hantar pemindahan",
  "Accept task": "Terima tugas",
  "Verify arrival": "Sahkan ketibaan",
  "Shortage prevented": "Kekurangan dicegah",
  "Reset demo": "Set semula demo",
  "Porter phone": "Telefon porter",
  "Built for better hospital flow":
    "Dibina untuk aliran hospital yang lebih baik",
  "Demonstration environment": "Persekitaran demonstrasi",
  "No patient-identifiable data": "Tiada data peribadi pesakit",
  // Search dialog
  "Search workspace": "Cari ruang kerja",
  "Jump to a page or find a tracked asset.":
    "Pergi ke halaman atau cari aset yang dijejaki.",
  "Try “wheelchair”, “Ward B”, or an asset code":
    "Cuba “kerusi roda”, “Wad B”, atau kod aset",
  "Search pages or equipment": "Cari halaman atau peralatan",
  "Workspace pages": "Halaman ruang kerja",
  "No matching results": "Tiada hasil sepadan",
  "Try an asset code, equipment type, or page name.":
    "Cuba kod aset, jenis peralatan atau nama halaman.",
  "Equipment matches": "Padanan peralatan",
  // Notifications
  "Operational alerts": "Amaran operasi",
  "item needs": "item memerlukan perhatian",
  "items need": "item memerlukan perhatian",
  "your attention.": "anda.",
  "Security hold": "Pegangan keselamatan",
  "A reader detected movement without a matching transfer order.":
    "Pembaca mengesan pergerakan tanpa pesanan pemindahan yang sepadan.",
  "Review equipment": "Semak peralatan",
  "You're all caught up": "Semua telah selesai",
  "No high-risk zones or security holds in the current snapshot.":
    "Tiada zon berisiko tinggi atau pegangan keselamatan dalam snapshot semasa.",
  "Review recommendations": "Semak cadangan",
  // Appearance
  "Workspace appearance": "Rupa ruang kerja",
  "A calmer view for focused hospital operations.":
    "Paparan lebih tenang untuk operasi hospital yang fokus.",
  "Clinical Blue": "Biru klinikal",
  "Deep navy navigation, clinical blue actions, and calm, high-legibility surfaces. Green, amber, and red are reserved for operational status.":
    "Navigasi biru tua, tindakan biru klinikal dan permukaan yang tenang serta mudah dibaca. Hijau, ambar dan merah dikhaskan untuk status operasi.",
  "Information density": "Ketumpatan maklumat",
  Comfortable: "Selesa",
  "Room to read and focus": "Ruang untuk membaca dan fokus",
  Compact: "Padat",
  "More data on screen": "Lebih banyak data pada skrin",
  "Higher contrast": "Kontras lebih tinggi",
  "Stronger text and panel boundaries for easier scanning.":
    "Teks dan sempadan panel lebih jelas untuk imbasan pantas.",
  "Preferences are saved on this device. System reduced-motion settings are respected automatically.":
    "Pilihan disimpan pada peranti ini. Tetapan gerakan yang dikurangkan sistem dihormati secara automatik.",
  "Restore defaults": "Pulihkan nilai lalai",
  // Help
  "Less searching. Better patient flow.":
    "Kurang mencari. Aliran pesakit lebih baik.",
  "Your hospital operations workspace, at a glance.":
    "Ruang kerja operasi hospital anda, sepintas lalu.",
  "Find every asset": "Cari setiap aset",
  "Open the live facility map to inspect wards, reader locations, and available equipment.":
    "Buka peta kemudahan langsung untuk memeriksa wad, lokasi pembaca dan peralatan tersedia.",
  "Anticipate a shortage": "Jangka kekurangan",
  "Review forecasts based on patient occupancy and turn recommendations into workforce tasks.":
    "Semak ramalan berdasarkan penghunian pesakit dan tukar cadangan kepada tugas tenaga kerja.",
  "Coordinate the response": "Selaraskan tindak balas",
  "Use the porter phone to accept a task and verify arrival. The dashboard updates with the result.":
    "Gunakan telefon porter untuk menerima tugas dan mengesahkan ketibaan. Papan pemuka dikemas kini dengan keputusan.",
  "This is a demonstration environment. RFID readers, ADT updates, network latency, and the patient surge are simulated. No patient-identifiable information is used.":
    "Ini ialah persekitaran demonstrasi. Pembaca RFID, kemas kini ADT, kependaman rangkaian dan lonjakan pesakit adalah simulasi. Tiada maklumat peribadi pesakit digunakan.",
  "Run the guided demonstration": "Jalankan demo berpandu",
  // Porter dialog
  "Accept a dispatch and verify equipment arrival.":
    "Terima penghantaran dan sahkan ketibaan peralatan.",
  // Dashboard
  "Central General Hospital · Main campus":
    "Hospital Umum Pusat · Kampus utama",
  "Hospital overview": "Gambaran keseluruhan hospital",
  "A clear view of your equipment, your wards, and what needs attention.":
    "Pandangan jelas tentang peralatan, wad anda dan perkara yang memerlukan perhatian.",
  "Export snapshot": "Eksport ringkasan",
  "Facility health": "Kesihatan kemudahan",
  Stable: "Stabil",
  Monitor: "Pantau",
  "Action needed": "Tindakan diperlukan",
  of: "daripada",
  "zones healthy": "zon sihat",
  "Equipment available": "Peralatan tersedia",
  assets: "aset",
  ready: "tersedia",
  "in use": "sedang digunakan",
  "in transit": "dalam transit",
  "Patient occupancy": "Penghunian pesakit",
  beds: "katil",
  "patient beds unoccupied": "katil pesakit tidak dihuni",
  "Open workforce tasks": "Tugas tenaga kerja terbuka",
  active: "aktif",
  "high priority": "keutamaan tinggi",
  completed: "selesai",
  "needs an intervention ·": "memerlukan intervensi ·",
  risk: "risiko",
  "wheelchairs forecast.": "kerusi roda diramalkan.",
  "ready on the ward.": "sedia di wad.",
  "An equipment redistribution is recommended.":
    "Pengagihan semula peralatan disyorkan.",
  "Review action": "Semak tindakan",
  // Facility overview
  "Live facility overview": "Gambaran kemudahan langsung",
  "Equipment readiness across your clinical zones":
    "Kesediaan peralatan merentasi zon klinikal anda",
  "Level 2": "Aras 2",
  "General medicine": "Perubatan am",
  "Acute care & telemetry": "Penjagaan akut & telemetri",
  "Trauma & triage": "Trauma & triage",
  "Orthopedics & rehabilitation": "Ortopedik & pemulihan",
  Syncing: "Menyegerak",
  "patient beds occupied": "katil pesakit dihuni",
  "Connected clinical corridor": "Koridor klinikal bersambung",
  Healthy: "Sihat",
  "At risk": "Berisiko",
  Critical: "Kritikal",
  "Waiting for telemetry": "Menunggu telemetri",
  forecast: "ramalan",
  returning: "kembali",
  "Open digital twin": "Buka kembar digital",
  // AI action center
  "AI action center": "Pusat tindakan AI",
  "Prioritized recommendations, ready to act on":
    "Cadangan keutamaan, sedia untuk dilaksanakan",
  new: "baharu",
  "High priority": "Keutamaan tinggi",
  Suggested: "Dicadangkan",
  confidence: "keyakinan",
  "Use spare capacity in a nearby ward to cover the forecast gap.":
    "Gunakan kapasiti lebihan di wad berdekatan untuk menampung jurang ramalan.",
  "units recommended for": "unit disyorkan untuk",
  "Task active": "Tugas aktif",
  "Create task": "Cipta tugas",
  "Occupancy-driven recommendations": "Cadangan dipacu penghunian",
  "View all": "Lihat semua",
  // Occupancy strip
  "Patient flow informs where equipment is needed next.":
    "Aliran pesakit menunjukkan di mana peralatan diperlukan seterusnya.",
  "Demo ADT feed": "Suapan ADT demo",
  Surge: "Lonjakan",
  full: "penuh",
  admits: "kemasukan",
  discharges: "discaj",
  chairs: "kerusi",
  "Simulate admissions": "Simulasi kemasukan",
  // Fleet & queue
  "Fleet availability": "Ketersediaan peralatan",
  "Ready equipment, by asset type": "Peralatan sedia, mengikut jenis aset",
  "View inventory": "Lihat inventori",
  Wheelchairs: "Kerusi roda",
  "Transport beds": "Katil pengangkutan",
  "Emergency carts": "Troli kecemasan",
  "Portable equipment": "Peralatan mudah alih",
  tracked: "dijejaki",
  available: "tersedia",
  "Workforce queue": "Giliran tugas",
  "The next actions keeping your hospital moving":
    "Tindakan seterusnya memastikan hospital anda bergerak",
  "Task board": "Papan tugas",
  "In transit": "Dalam transit",
  Assign: "Serahkan",
  "All tasks completed": "Semua tugas selesai",
  "Completed transfers are reflected in your live equipment inventory.":
    "Pemindahan selesai dicerminkan dalam inventori peralatan langsung anda.",
  "Porter actions are reflected in the next live snapshot.":
    "Tindakan porter dicerminkan dalam snapshot langsung seterusnya.",
  // Story panel
  "Predict. Redistribute. Prevent.": "Ramalan. Agih Semula. Cegah.",
  "Interactive demo": "Demo interaktif",
  "See how four existing wheelchairs can prevent a Ward B shortage.":
    "Lihat bagaimana empat kerusi roda sedia ada boleh mencegah kekurangan di Wad B.",
  "See workflow": "Lihat aliran kerja",
  "Less detail": "Kurang butiran",
  "Play 35s demo": "Main demo 35 saat",
  "Observe patient flow": "Perhati aliran pesakit",
  "Predict the shortage": "Ramal kekurangan",
  "Redistribute equipment": "Agih semula peralatan",
  "Coordinate the porter": "Selaraskan porter",
  "Prevent the shortage": "Cegah kekurangan",
  "beds occupied.": "katil dihuni.",
  "admissions pending in Ward B.": "kemasukan menunggu di Wad B.",
  "needed −": "diperlukan −",
  short: "kurang",
  "In the guided surge: transfer 4 wheelchairs from Ward C, preserving its local safety buffer.":
    "Dalam lonjakan berpandu: pindahkan 4 kerusi roda dari Wad C, sambil mengekalkan penimbal keselamatannya.",
  "Accept the task, scan equipment out, and verify its arrival at Ward B.":
    "Terima tugas, imbas keluar peralatan dan sahkan ketibaannya di Wad B.",
  "The demo moves risk from 91% to 11% using equipment already on site.":
    "Demo menggerakkan risiko dari 91% ke 11% menggunakan peralatan sedia ada di tapak.",
  "Ward B surge demand is now covered. No purchase needed.":
    "Permintaan lonjakan Wad B kini ditampung. Tiada pembelian diperlukan.",
  "Open porter phone": "Buka telefon porter",
  "Take the workflow to a second screen": "Bawa aliran kerja ke skrin kedua",
  "Scan on a phone if this deployment is accessible. The in-app porter workspace always works on the same screen.":
    "Imbas pada telefon jika deployment ini boleh diakses. Ruang kerja porter dalam aplikasi sentiasa berfungsi pada skrin yang sama.",
  "Redistribute, don't replace.": "Agih semula, jangan ganti.",
  "wheelchairs redeployed": "kerusi roda diagihkan semula",
  "illustrative purchase cost avoided": "kos pembelian ilustrasi dielakkan",
  "Demo estimate · $1,500 / chair": "Anggaran demo · $1,500 / kerusi",
  // Recent activity
  "Recent activity": "Aktiviti terkini",
  "Equipment movement, patient flow, and AI decisions in one timeline":
    "Pergerakan peralatan, aliran pesakit dan keputusan AI dalam satu garis masa",
  "All events": "Semua acara",
  Equipment: "Peralatan",
  Intelligence: "Inteligensi",
  "No events in this category yet.": "Tiada acara dalam kategori ini lagi.",
  "Simulated RFID / ADT feed": "Suapan RFID / ADT simulasi",
  "Last synchronized": "Terakhir disegerak",
  "Synchronizing\u2026": "Menyegerak\u2026",
  "Waiting for hospital data": "Menunggu data hospital",
  "The operational snapshot is temporarily unavailable. Reconnect to load your workspace.":
    "Snapshot operasi tidak tersedia buat sementara waktu. Sambung semula untuk memuatkan ruang kerja anda.",
  Reconnect: "Sambung semula",
  // Statuses & types (values stored in English)
  Available: "Tersedia",
  "In Use": "Sedang Digunakan",
  "In Transit": "Dalam Transit",
  "Security Hold": "Pegangan Keselamatan",
  Created: "Dicipta",
  Assigned: "Diserahkan",
  Accepted: "Diterima",
  Completed: "Selesai",
  Wheelchair: "Kerusi Roda",
  "Transport Bed": "Katil Pengangkutan",
  "Emergency Cart": "Troli Kecemasan",
  "Portable Medical Equipment": "Peralatan Mudah Alih",
  "RFID Gate": "Gerbang RFID",
  "QR Scan": "Imbasan QR",
  "Mobile Workforce": "Tenaga Kerja Mudah Alih",
  CRITICAL: "KRITIKAL",
  HIGH: "TINGGI",
  MEDIUM: "SEDERHANA",
  "Critical priority": "Keutamaan kritikal",
  "Standard priority": "Keutamaan standard",
  // Assets page
  "Equipment intelligence": "Inteligensi peralatan",
  "Locate equipment, monitor availability, and keep supplies ahead of demand.":
    "Cari peralatan, pantau ketersediaan dan pastikan bekalan mendahului permintaan.",
  "Export inventory": "Eksport inventori",
  "Tracked equipment": "Peralatan dijejaki",
  "Wheelchairs, beds & clinical equipment":
    "Kerusi roda, katil & peralatan klinikal",
  "Available now": "Tersedia sekarang",
  "Ready for immediate clinical use": "Sedia untuk kegunaan klinikal segera",
  "Currently in use": "Sedang digunakan",
  "additional assets in transit": "aset tambahan dalam transit",
  "Security holds": "Pegangan keselamatan",
  "Movement requires investigation": "Pergerakan memerlukan siasatan",
  "No unauthorized exits detected": "Tiada keluar tanpa kebenaran dikesan",
  "Medical equipment": "Peralatan perubatan",
  "Consumable supplies": "Bekalan guna habis",
  "Search code, type or RFID tag…": "Cari kod, jenis atau tag RFID…",
  "Search supply name or SKU…": "Cari nama bekalan atau SKU…",
  "Search inventory": "Cari inventori",
  "All locations": "Semua lokasi",
  "All equipment": "Semua peralatan",
  "All statuses": "Semua status",
  "Clear filters": "Kosongkan penapis",
  Location: "Lokasi",
  Availability: "Ketersediaan",
  "Last detected": "Terakhir dikesan",
  "RFID tag": "Tag RFID",
  Actions: "Tindakan",
  "No equipment matches": "Tiada peralatan sepadan",
  "Loading tracked assets…": "Memuatkan aset dijejaki…",
  "Try another search, location, or availability filter.":
    "Cuba carian, lokasi atau penapis ketersediaan lain.",
  "Previous page": "Halaman sebelumnya",
  "Next page": "Halaman seterusnya",
  Page: "Halaman",
  supply: "bekalan",
  "par level": "aras par",
  Consumption: "Penggunaan",
  "units / hour": "unit / jam",
  "Consume 12": "Guna 12",
  "Restock 24": "Isi semula 24",
  "No supplies in this view": "Tiada bekalan dalam paparan ini",
  "Change the location or search to see tracked consumables.":
    "Tukar lokasi atau carian untuk melihat bekalan guna habis yang dijejaki.",
  "Simulated reader updates recalculate location, availability, and zone risk.":
    "Kemas kini pembaca simulasi mengira semula lokasi, ketersediaan dan risiko zon.",
  "Reader location": "Lokasi pembaca",
  "Clinical zones": "Zon klinikal",
  "Transit & controlled exits": "Transit & pintu keluar terkawal",
  "Equipment availability": "Ketersediaan peralatan",
  "This simulates an RFID reader scan. Controlled exits check for a transfer order and may place equipment on a security hold.":
    "Ini mensimulasikan imbasan pembaca RFID. Pintu keluar terkawal menyemak pesanan pemindahan dan boleh meletakkan peralatan di bawah pegangan keselamatan.",
  Cancel: "Batal",
  "Record reader scan": "Rekod imbasan pembaca",
  "QR check-out": "Daftar keluar QR",
  "QR release": "Lepaskan QR",
  "Simulate gate exit": "Simulasi keluar pintu",
  "Filter by location": "Tapis mengikut lokasi",
  "Filter by asset type": "Tapis mengikut jenis aset",
  "Filter by status": "Tapis mengikut status",
  // Recommendations page
  "Predictive intelligence": "Inteligensi ramalan",
  "Anticipate equipment shortages, understand the drivers, and coordinate a response.":
    "Jangka kekurangan peralatan, fahami faktornya dan selaraskan tindak balas.",
  "Run a scenario": "Jalankan senario",
  "Open recommendations": "Cadangan terbuka",
  "Ready for workforce dispatch": "Sedia untuk penghantaran tenaga kerja",
  "Highest zone risk": "Risiko zon tertinggi",
  "Across all monitored clinical zones":
    "Merentasi semua zon klinikal yang dipantau",
  "Recommendation confidence": "Keyakinan cadangan",
  "Prototype heuristic · not validated accuracy":
    "Heuristik prototaip · ketepatan belum disahkan",
  "Forecast equipment gap": "Jurang peralatan ramalan",
  "After accounting for returning wheelchairs":
    "Selepas mengambil kira kerusi roda yang kembali",
  "Recommended interventions": "Intervensi disyorkan",
  "Redistribute existing capacity before considering additional equipment.":
    "Agihkan semula kapasiti sedia ada sebelum mempertimbangkan peralatan tambahan.",
  recommendations: "cadangan",
  "Task dispatched": "Tugas dihantar",
  "Create workforce task": "Cipta tugas tenaga kerja",
  "No immediate intervention needed": "Tiada intervensi segera diperlukan",
  "The current equipment capacity meets the projected demand.":
    "Kapasiti peralatan semasa memenuhi permintaan yang diunjurkan.",
  "Forecast & explainability": "Ramalan & kebolehjelasan",
  "Inspect the next six hours and the factors behind each zone’s risk.":
    "Periksa enam jam berikutnya dan faktor di sebalik risiko setiap zon.",
  "Inspect zone forecast": "Periksa ramalan zon",
  "Wheelchair readiness · Current forecast":
    "Kesediaan kerusi roda · Ramalan semasa",
  Returning: "Kembali",
  Needed: "Diperlukan",
  "What is driving this score?": "Apakah yang mendorong skor ini?",
  "Feature contributions to a base score of 12 points.":
    "Sumbangan ciri kepada skor asas 12 mata.",
  "Demand vs. Capacity Gap": "Jurangkan permintaan vs kapasiti",
  "Patient Occupancy & Admissions": "Penghunian pesakit & kemasukan",
  "Fleet Utilisation": "Penggunaan armada",
  "PPE Burn Horizon": "Horizon penggunaan PPE",
  "Ready Pool on Floor": "Stok sedia di wad",
  pts: "mata",
  "Prototype model: hand-calibrated, XGBoost-style rules with occupancy-based forecasting. Scores and confidence are not clinically validated.":
    "Model prototaip: peraturan gaya XGBoost yang dikalibrasi tangan dengan ramalan berpandukan penghunian. Skor dan keyakinan belum disahkan secara klinikal.",
  "Forecast scenario lab": "Makmal senario ramalan",
  "Explore a hypothetical demand change without editing the live occupancy feed.":
    "Teroka perubahan permintaan hipotetikal tanpa mengedit suapan penghunian langsung.",
  "Clinical zone": "Zon klinikal",
  "Available wheelchairs": "Kerusi roda tersedia",
  "Baseline demand": "Permintaan asas",
  "Admission multiplier": "Pengganda kemasukan",
  "PPE supply horizon": "Horizon bekalan PPE",
  "Assumes 3 returning wheelchairs and a donor surplus of 4.":
    "Menganggap 3 kerusi roda kembali dan lebihan penderma 4.",
  "Run forecast": "Jalankan ramalan",
  "Calculating forecast…": "Mengira ramalan…",
  "The prediction could not be completed. Please try again.":
    "Ramalan tidak dapat diselesaikan. Sila cuba lagi.",
  "Prediction unavailable. Please try again.":
    "Ramalan tidak tersedia. Sila cuba lagi.",
  "Simulation result": "Keputusan simulasi",
  needed: "diperlukan",
  "Create a real workforce task": "Cipta tugas tenaga kerja sebenar",
  // Tasks page
  "Workforce coordination": "Penyelarasan tenaga kerja",
  "Turn recommendations into action. Assign, move, and verify equipment in one place.":
    "Tukar cadangan kepada tindakan. Serahkan, pindahkan dan sahkan peralatan di satu tempat.",
  "Awaiting assignment": "Menunggu penyerahan",
  "Assigned to staff": "Diserahkan kepada staf",
  "Transfers in progress": "Pemindahan sedang berjalan",
  "Verified completions": "Penyelesaian disahkan",
  "Ready for dispatch": "Sedia untuk dihantar",
  "Waiting for porter acceptance": "Menunggu penerimaan porter",
  "Equipment is on the move": "Peralatan sedang bergerak",
  "Inventory updated on arrival": "Inventori dikemas kini apabila tiba",
  "Operational board": "Papan operasi",
  "total tasks": "jumlah tugas",
  "Reader-verified workflow": "Aliran kerja disahkan pembaca",
  No: "Tiada",
  tasks: "tugas",
  "Assign to": "Serahkan kepada",
  "Select a team member": "Pilih ahli pasukan",
  "Accept & scan out": "Terima & imbas keluar",
  "Completed transfers update the live inventory and recalculate the receiving ward’s risk.":
    "Pemindahan selesai mengemas kini inventori langsung dan mengira semula risiko wad penerima.",
  "Create a workforce task": "Cipta tugas tenaga kerja",
  "Coordinate an equipment transfer between clinical zones.":
    "Selaraskan pemindahan peralatan antara zon klinikal.",
  "Task description": "Perihalan tugas",
  From: "Dari",
  To: "Ke",
  "Equipment type": "Jenis peralatan",
  Quantity: "Kuantiti",
  Priority: "Keutamaan",
  "Assign later": "Serahkan kemudian",
  Medium: "Sederhana",
  High: "Tinggi",
  "Choose a different destination for this transfer.":
    "Pilih destinasi lain untuk pemindahan ini.",
  "Enter a whole quantity between 1 and 12.":
    "Masukkan kuantiti penuh antara 1 dan 12.",
  // Digital twin
  "Live spatial intelligence": "Inteligensi spatial langsung",
  "A connected view of your wards, equipment, and movement across the hospital.":
    "Pandangan bersambung tentang wad, peralatan dan pergerakan merentasi hospital anda.",
  "assets detected outside clinical wards": "aset dikesan di luar wad klinikal",
  "Level 2 · Clinical floor": "Aras 2 · Tingkat klinikal",
  "General Medicine & Post-Op": "Perubatan Am & Pasca Bedah",
  "Acute Care & Telemetry": "Penjagaan Akut & Telemetri",
  "Trauma & Triage Intake": "Pengambilan Trauma & Triage",
  "Orthopedics & Mobility Rehab": "Ortopedik & Pemulihan Mobiliti",
  "NORTH-WEST WING": "SAYAP BARAT LAUT",
  "NORTH-EAST WING": "SAYAP TIMUR LAUT",
  "SOUTH-WEST WING": "SAYAP BARAT DAYA",
  "SOUTH-EAST WING": "SAYAP TENGGARA",
  RISK: "RISIKO",
  "WEST CLINICAL CORRIDOR • 5G MESH": "KORIDOR KLINIKAL BARAT • MESH 5G",
  "EAST MOBILITY CORRIDOR C↔B": "KORIDOR MOBILITI TIMUR C↔B",
  "LIFT L2": "LIF L2",
  "MAIN GATE · UHF + 5G": "PINTU UTAMA · UHF + 5G",
  "ASSET(S) ON SECURITY HOLD": "ASET DI BAWAH PEGANGAN KESELAMATAN",
  "AI ROUTE: 4 WC C → B": "LALUAN AI: 4 WC C → B",
  "4 WC IN TRANSIT (5G)": "4 WC DALAM TRANSIT (5G)",
  "ETA 3.2 MIN • RFID TRACKED": "ETA 3.2 MIN • DIJEJAKI RFID",
  "UHF reader (doorway)": "Pembaca UHF (pintu)",
  "Ethernet patch →": "Patch Ethernet →",
  "5G indoor gateway": "Gerbang dalaman 5G",
  "Surge engine · map · dispatch": "Enjin lonjakan · peta · penghantaran",
  "simulated loop ·": "loop simulasi ·",
  online: "dalam talian",
  "controlled exit": "pintu keluar terkawal",
  "on hold": "ditahan",
  "Ward A doorway": "Pintu Wad A",
  "Ward B doorway": "Pintu Wad B",
  "Ward C doorway": "Pintu Wad C",
  "ED triage entrance": "Pintu masuk triage ED",
  "Level 2 elevator lobby": "Lobi lif Aras 2",
  "Ambulance bay doors": "Pintu teluk ambulans",
  "Main entrance gate": "Pintu masuk utama",
  read: "dibaca",
  "AI Zone Forecast": "Ramalan Zon AI",
  Confidence: "Keyakinan",
  "Expected Demand": "Permintaan Dijangka",
  "Shortage Gap": "Jurang Kekurangan",
  "Zone Intervention Actions": "Tindakan Intervensi Zon",
  Active: "Aktif",
  "Zone RFID Assets": "Aset RFID Zon",
  "Simulate reader scan": "Simulasi imbasan pembaca",
  Wards: "Wad",
  "Readers (transit / exits)": "Pembaca (transit / keluar)",
  "Zone Smart-Cabinet Inventory": "Inventori Kabinet Pintar Zon",
  "AI Demand": "Permintaan AI",
  "Beds · Admits": "Katil · Masuk",
  "IN TRANSIT": "DALAM TRANSIT",
  TAGS: "TAG",
  // Porter phone
  "Mobility porter · On shift": "Porter mobiliti · Sedang bertugas",
  "5G · simulated": "5G · simulasi",
  "Ward B readiness": "Kesediaan Wad B",
  "Ward B transfer verified. Shortage prevented.":
    "Pemindahan Wad B disahkan. Kekurangan dicegah.",
  "Your next assignment": "Tugasan anda seterusnya",
  "AI-recommended": "Disyorkan AI",
  Pickup: "Lokasi ambil",
  Destination: "Destinasi",
  "Task received": "Tugas diterima",
  "Accepted · chairs scanned out": "Diterima · kerusi diimbas keluar",
  "Arrival verified at RFID gate": "Ketibaan disahkan di gerbang RFID",
  "Accept & scan out chairs": "Terima & imbas keluar kerusi",
  "RFID gate": "Gerbang RFID",
  "Arrived at": "Tiba di",
  "Sending…": "Menghantar…",
  "Verifying…": "Mengesahkan…",
  "Guided demonstration is running": "Demo berpandu sedang berjalan",
  "Updates the shared hospital inventory":
    "Mengemas kini inventori hospital dikongsi",
  "All tasks done": "Semua tugas selesai",
  "Listening for tasks…": "Menunggu tugas…",
  "New AI-dispatched tasks appear here instantly over Ultra5G.":
    "Tugas baharu yang dihantar AI muncul di sini serta-merta melalui Ultra5G.",
  "Handheld view": "Paparan mudah alih",
  "Open command dashboard": "Buka papan pemuka arahan",
  "Updating dispatch…": "Mengemas kini penghantaran…",
  "Confirm arrival · RFID gate": "Sahkan ketibaan · Gerbang RFID",
  "Pause live updates": "Jeda kemas kini langsung",
  "Resume live updates": "Sambung kemas kini langsung",
  "Connecting to the database": "Menyambung ke pangkalan data",
  "Main navigation": "Navigasi utama",
  "Patient surge simulation controls": "Kawalan simulasi lonjakan pesakit",
  "Normal shift": "Syif biasa",
  "Surge predicted": "Lonjakan diramalkan",
  "AI recommends": "AI mengesyorkan",
  "Porter on the move": "Porter sedang bergerak",
  "Dispatch received": "Penghantaran diterima",
  "Equipment scanned out": "Peralatan diimbas keluar",
  "Arrival verified": "Ketibaan disahkan",
  "Last sync": "Segerak terakhir",
  "Dismiss notification": "Tutup pemberitahuan",
  "Open porter workspace on this screen":
    "Buka ruang kerja porter pada skrin ini",
  "View equipment": "Lihat peralatan",
  "Open live facility map": "Buka peta kemudahan langsung",
  "Manage equipment": "Urus peralatan",

  "Occupancy and ready equipment drive the forecast.":
    "Penghunian dan peralatan sedia memacu ramalan.",
  "12 ready + 3 returning cover demand of 15. Ward B risk is now 11%.":
    "12 sedia + 3 kembali menampung permintaan 15. Risiko Wad B kini 11%.",
  "Remove 3 pending admissions": "Alih keluar 3 kemasukan menunggu",
  "Add 3 pending admissions": "Tambah 3 kemasukan menunggu",
  occupancy: "penghunian",

  "Open overview": "Buka gambaran keseluruhan",
  "Listening for dispatches": "Menunggu penghantaran",
  Manage: "Urus",
  "tag battery": "bateri tag",
  "0 matching assets": "0 aset sepadan",
  "Inventory category": "Kategori inventori",
  "Record a reader update.": "Rekod kemas kini pembaca.",
  Inspect: "Periksa",
  Avail: "Sedia",
  Req: "Perlu",
  Burn: "Penggunaan",
  "Interactive hospital facility zones": "Zon kemudahan hospital interaktif",
  Move: "Pindah",
  "to zone": "ke zon",
  "Forecast demand": "Permintaan ramalan",
  "Available + returning": "Tersedia + kembali",
  "Close dialog": "Tutup dialog",
  "Crash carts": "Troli kecemasan",
  "Locate wheelchairs, beds, crash carts and portable equipment, and see what is ready to use.":
    "Cari kerusi roda, katil, troli kecemasan dan peralatan mudah alih, serta lihat apa yang sedia digunakan.",
  "No ward can safely spare equipment. Rental is the last resort.":
    "Tiada wad boleh melepaskan peralatan dengan selamat. Sewaan ialah pilihan terakhir.",
  "No immediate interventions": "Tiada intervensi segera",
  "Equipment capacity is sufficient for the current forecast.":
    "Kapasiti peralatan mencukupi untuk ramalan semasa.",
  "Loading hospital overview": "Memuatkan gambaran keseluruhan hospital",
  Recommended: "Disyorkan",
  "Last verified": "Terakhir disahkan",
  "You’re all caught up": "Semua telah selesai",
  "New equipment transfers will appear here when assigned.":
    "Pemindahan peralatan baharu akan muncul di sini apabila diserahkan.",
  "Accept & scan out equipment": "Terima & imbas keluar peralatan",
  "Ethernet patch": "Patch Ethernet",
  "Assign task": "Serahkan tugas",
  "AMB BAY": "TELUK AMB",
  "Ultra5G RFID Gate": "Gerbang RFID Ultra5G",
  "Mobile QR Scan": "Imbasan QR Mudah Alih",
  "No ward has wheelchairs above its safety floor. Short-term rental is the last resort after redistribution.":
    "Tiada wad mempunyai kerusi roda melebihi paras keselamatannya. Sewaan jangka pendek ialah pilihan terakhir selepas pengagihan semula.",
  "Ultra5G RFID Gate B-North verified 8 available wheelchairs in Ward B staging bay (Risk: 12%).":
    "Gerbang RFID Ultra5G B-Utara mengesahkan 8 kerusi roda tersedia di ruang menunggu Wad B (Risiko: 12%).",
  "Mobile QR scan confirmed 11 available wheelchairs in Ward C (+6 surplus buffer).":
    "Imbasan QR mudah alih mengesahkan 11 kerusi roda tersedia di Wad C (penimbal lebihan +6).",
  "Crash cart RFID tag audit in Ward A":
    "Audit tag RFID troli kecemasan di Wad A",
  "Ward B: 18 of 24 beds, 2 admissions pending. AI derives 7 wheelchairs needed; 8 are ready. Risk 12%.":
    "Wad B: 18 daripada 24 katil, 2 kemasukan menunggu. AI mengira 7 kerusi roda diperlukan; 8 sedia. Risiko 12%.",
  "Bed-management feed: 9 admissions pending from ED. AI derives 15 chairs needed vs 8 ready + 3 returning, so 4 short. Risk 91%, before any patient waits.":
    "Suapan pengurusan katil: 9 kemasukan menunggu dari ED. AI mengira 15 kerusi diperlukan berbanding 8 sedia + 3 kembali, jadi kurang 4. Risiko 91%, sebelum mana-mana pesakit menunggu.",
  "Ward C has 6 idle chairs. AI says: move 4 to Ward B. Task is pushed to a porter's phone over Ultra5G.":
    "Wad C mempunyai 6 kerusi terbiar. AI mengesyorkan: pindahkan 4 ke Wad B. Tugas dihantar ke telefon porter melalui Ultra5G.",
  "Porter accepts on the handheld. Ward C doorway reader sees 4 chairs leave; the elevator-lobby reader tracks them in transit.":
    "Porter menerima pada peranti mudah alih. Pembaca pintu Wad C mengesan 4 kerusi keluar; pembaca lobi lif menjejakinya dalam transit.",
  "Ward B doorway reader confirms arrival over 5G. Risk 91% → 11%. Zero wheelchairs bought: existing equipment, better used.":
    "Pembaca pintu Wad B mengesahkan ketibaan melalui 5G. Risiko 91% → 11%. Tiada kerusi roda dibeli: peralatan sedia ada, digunakan dengan lebih baik.",
  "WARD B SURGE DETECTED: Expected Demand = 15, Available = 8, Risk Score = 91%. Recommendation generated.":
    "LONJAKAN WAD B DIKESAN: Permintaan dijangka = 15, Tersedia = 8, Skor risiko = 91%. Cadangan dijana.",
  "WORKFORCE TASK DISPATCHED: Transfer 4 wheelchairs from Ward C to Ward B assigned to Marcus Vance.":
    "TUGAS TENAGA KERJA DIHANTAR: Pindahkan 4 kerusi roda dari Wad C ke Wad B, diserahkan kepada Marcus Vance.",
  "STAFF ACCEPTED VIA 5G HANDHELD: 4 wheelchairs scanned In Transit out of Ward C.":
    "STAF MENERIMA MELALUI PERANTI 5G: 4 kerusi roda diimbas Dalam Transit keluar dari Wad C.",
  "SHORTAGE PREVENTED: 4 wheelchairs arrived in Ward B via Ultra5G RFID Gate. Risk Score dropped to 11%!":
    "KEKURANGAN DICEGAH: 4 kerusi roda tiba di Wad B melalui Gerbang RFID Ultra5G. Skor risiko turun ke 11%!",
  "Baseline hospital telemetry restored (Ward B: 8 wheelchairs, Risk Score: 12%).":
    "Telemetri asas hospital dipulihkan (Wad B: 8 kerusi roda, Skor risiko: 12%).",
};

interface LanguageContextValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: (english: string) => string;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: "en",
  setLang: () => undefined,
  t: (english) => english,
});

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === "ms" || saved === "en") setLangState(saved);
    } catch {
      /* Storage may be unavailable in restricted previews. */
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    document.documentElement.lang = lang === "ms" ? "ms-MY" : "en-GB";
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      /* Keep the language for this session only. */
    }
  }, [lang, ready]);

  const setLang = useCallback((next: Lang) => setLangState(next), []);
  const t = useCallback(
    (english: string) =>
      lang === "ms" ? (TRANSLATIONS[english] ?? english) : english,
    [lang],
  );

  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t]);
  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}

/** Display label for a zone or reader site, localized without changing stored values. */
export function locationLabel(name: string, lang: Lang): string {
  if (lang !== "ms") return name;
  const map: Record<string, string> = {
    "Ward A": "Wad A",
    "Ward B": "Wad B",
    "Ward C": "Wad C",
    "Emergency Department": "Jabatan Kecemasan",
    "Elevator Lobby L2": "Lobi Lif L2",
    "ED Ambulance Bay": "Teluk Ambulans ED",
    "Main Gate": "Pintu Utama",
  };
  return map[name] ?? name;
}

const EQUIPMENT_NOUNS: Record<string, string> = {
  wheelchair: "kerusi roda",
  "transport bed": "katil pengangkutan",
  "emergency cart": "troli kecemasan",
  "portable medical equipment": "peralatan perubatan mudah alih",
};

function noun(text: string): string {
  const key = text
    .toLowerCase()
    .replace(/\(s\)$/, "")
    .replace(/s$/, "")
    .trim();
  return EQUIPMENT_NOUNS[key] ?? text;
}

const tr = (text: string) => TRANSLATIONS[text] ?? text;
const loc = (name: string) => locationLabel(name, "ms");

type Template = [RegExp, (m: RegExpMatchArray) => string];

/** Sentence templates for server-generated text. Codes, IDs and numbers pass through unchanged. */
const TEMPLATES: Template[] = [
  [
    /^Transfer (\d+) (.+?) from (.+) to (.+)$/,
    (m) => `Pindahkan ${m[1]} ${noun(m[2])} dari ${loc(m[3])} ke ${loc(m[4])}`,
  ],
  [
    /^Escalate: rent (\d+) wheelchairs for (.+)$/,
    (m) => `Eskalasi: sewa ${m[1]} kerusi roda untuk ${loc(m[2])}`,
  ],
  [
    /^CRITICAL: (.+) needs (\d+) (.+?)s but has (\d+) available \+ (\d+) returning — (\d+) short\. Redistribute now\.$/,
    (m) =>
      `KRITIKAL: ${loc(m[1])} memerlukan ${m[2]} ${noun(m[3])} tetapi hanya ada ${m[4]} tersedia + ${m[5]} kembali — kurang ${m[6]}. Agihkan semula sekarang.`,
  ],
  [
    /^AT RISK: (.+) buffer is tight \((\d+) capacity vs (\d+) forecast\)\. Prepare a transfer\.$/,
    (m) =>
      `BERISIKO: Penimbal ${loc(m[1])} ketat (${m[2]} kapasiti berbanding ${m[3]} ramalan). Sediakan pemindahan.`,
  ],
  [
    /^SHORTAGE PREVENTED: (.+) surge demand of (\d+) is now covered \((\d+) available \+ (\d+) returning\)\. No purchase needed\.$/,
    (m) =>
      `KEKURANGAN DICEGAH: Permintaan lonjakan ${loc(m[1])} sebanyak ${m[2]} kini ditampung (${m[3]} tersedia + ${m[4]} kembali). Tiada pembelian diperlukan.`,
  ],
  [
    /^HEALTHY: (.+) has enough (.+?)s \((\d+) capacity vs (\d+) forecast\)\.$/,
    (m) =>
      `SIHAT: ${loc(m[1])} mempunyai ${noun(m[2])} yang mencukupi (${m[3]} kapasiti berbanding ${m[4]} ramalan).`,
  ],
  [
    /^(.+): forecast (\d+) vs (\d+) available \+ (\d+) returning = (\d+) short \(risk (\d+)%\)\. (.+) has (\d+) available and keeps (\d+) after the move, above its safety floor\. Uses existing idle equipment; nothing to buy\.$/,
    (m) =>
      `${loc(m[1])}: ramalan ${m[2]} berbanding ${m[3]} tersedia + ${m[4]} kembali = kurang ${m[5]} (risiko ${m[6]}%). ${loc(m[7])} mempunyai ${m[8]} tersedia dan mengekalkan ${m[9]} selepas pemindahan, melebihi paras keselamatannya. Menggunakan peralatan sedia ada yang terbiar; tiada pembelian diperlukan.`,
  ],
  [
    /^(.+): forecast (\d+) vs (\d+) available \+ (\d+) returning \(risk (\d+)%\)\. (\d+) idle chairs from (.+) are already dispatched\. Nothing to buy\.$/,
    (m) =>
      `${loc(m[1])}: ramalan ${m[2]} berbanding ${m[3]} tersedia + ${m[4]} kembali (risiko ${m[5]}%). ${m[6]} kerusi terbiar dari ${loc(m[7])} telah dihantar. Tiada pembelian diperlukan.`,
  ],
  [
    /^(\d+) forecast vs (\d+) available \+ (\d+) returning = (\d+) \((?:(\d+) short|\+(\d+) buffer)\)$/,
    (m) =>
      `${m[1]} ramalan berbanding ${m[2]} tersedia + ${m[3]} kembali = ${m[4]} (${m[5] ? `kurang ${m[5]}` : `penimbal +${m[6]}`})`,
  ],
  [
    /^(\d+) admissions pending, (\d+) discharges, (\d+)\/(\d+) beds \((\d+)%\) → (\d+) chairs \((surge|normal)\)$/,
    (m) =>
      `${m[1]} kemasukan menunggu, ${m[2]} discaj, ${m[3]}/${m[4]} katil (${m[5]}%) → ${m[6]} kerusi (${m[7] === "surge" ? "lonjakan" : "biasa"})`,
  ],
  [
    /^([\d.]+)× intake multiplier \((surge active|normal flow)\)$/,
    (m) =>
      `Pengganda kemasukan ${m[1]}× (${m[2] === "surge active" ? "lonjakan aktif" : "aliran biasa"})`,
  ],
  [
    /^(\d+)% of (\d+) local units in use$/,
    (m) => `${m[1]}% daripada ${m[2]} unit tempatan sedang digunakan`,
  ],
  [/^(\d+) units ready now$/, (m) => `${m[1]} unit sedia sekarang`],
  [
    /^Bed-management feed: (.+) now (\d+)\/(\d+) beds occupied with (\d+) admissions pending from ED and (\d+) discharges queued\.$/,
    (m) =>
      `Suapan pengurusan katil: ${loc(m[1])} kini ${m[2]}/${m[3]} katil dihuni dengan ${m[4]} kemasukan menunggu dari ED dan ${m[5]} discaj dalam giliran.`,
  ],
  [
    /^Bed-management feed: (.+) (\d+)\/(\d+) beds, (\d+) admissions pending, (\d+) discharges → wheelchair demand (\d+)\.$/,
    (m) =>
      `Suapan pengurusan katil: ${loc(m[1])} ${m[2]}/${m[3]} katil, ${m[4]} kemasukan menunggu, ${m[5]} discaj → permintaan kerusi roda ${m[6]}.`,
  ],
  [
    /^ALERT: Patient surge in (.+)\. Occupancy-derived wheelchair demand jumped (\d+) → (\d+) against (\d+) available \+ (\d+) returning\.$/,
    (m) =>
      `AMARAN: Lonjakan pesakit di ${loc(m[1])}. Permintaan kerusi roda berdasarkan penghunian meningkat ${m[2]} → ${m[3]} berbanding ${m[4]} tersedia + ${m[5]} kembali.`,
  ],
  [
    /^XGBoost-style Risk Score escalated (\d+)% → (\d+)%\. Generated recommendation: "(.+)"\.$/,
    (m) =>
      `Skor risiko gaya XGBoost meningkat ${m[1]}% → ${m[2]}%. Cadangan dijana: "${localizeDynamic(m[3], "ms")}".`,
  ],
  [
    /^Workforce task #(\d+) \((\w+)\): "(.+)" dispatched to (.+)\.$/,
    (m) =>
      `Tugas tenaga kerja #${m[1]} (${tr(m[2])}): "${localizeDynamic(m[3], "ms")}" dihantar kepada ${m[4]}.`,
  ],
  [
    /^Workforce task #(\d+) \((\w+)\): "(.+)" queued for dispatch\.$/,
    (m) =>
      `Tugas tenaga kerja #${m[1]} (${tr(m[2])}): "${localizeDynamic(m[3], "ms")}" dalam giliran penghantaran.`,
  ],
  [
    /^5G Workforce Push: Task #(\d+) assigned to (.+)\.$/,
    (m) =>
      `Pemberitahuan tenaga kerja 5G: Tugas #${m[1]} diserahkan kepada ${m[2]}.`,
  ],
  [
    /^(.+) accepted Task #(\d+) and scanned (\d+) (.+?)\(s\) out of (.+) \(In Transit\)\.$/,
    (m) =>
      `${m[1]} menerima Tugas #${m[2]} dan mengimbas keluar ${m[3]} ${noun(m[4])} dari ${loc(m[5])} (Dalam Transit).`,
  ],
  [
    /^Ultra5G RFID Gate verified arrival of (\d+) (.+?)\(s\) into (.+)\. Shortage prevented!$/,
    (m) =>
      `Gerbang RFID Ultra5G mengesahkan ketibaan ${m[1]} ${noun(m[2])} di ${loc(m[3])}. Kekurangan dicegah!`,
  ],
  [
    /^AI Risk Recalculated for (.+): Risk Score dropped to (\d+)% \((\d+) available\)\. Operations Healthy\.$/,
    (m) =>
      `Risiko AI dikira semula untuk ${loc(m[1])}: skor risiko kini ${m[2]}% (${m[3]} tersedia). Operasi sihat.`,
  ],
  [
    /^UNAUTHORIZED MOVEMENT: (\S+) \((.+)\) read at (.+) with no transfer order from (.+)\. Security notified; asset placed on hold\. \[(.+)\]$/,
    (m) =>
      `PERGERAKAN TANPA KEBENARAN: ${m[1]} (${tr(m[2])}) dibaca di ${loc(m[3])} tanpa pesanan pemindahan dari ${loc(m[4])}. Keselamatan dimaklumkan; aset ditahan. [${m[5]}]`,
  ],
  [
    /^(\S+) read (\S+) \((.+)\): (.+) → (.+) \[(.+)\]\. \[(.+)\]$/,
    (m) =>
      `${m[1]} membaca ${m[2]} (${tr(m[3])}): ${loc(m[4])} → ${loc(m[5])} [${tr(m[6])}]. [${m[7]}]`,
  ],
  [
    /^Task created & dispatched via Ultra5G: "(.+)"$/,
    (m) =>
      `Tugas dicipta & dihantar melalui Ultra5G: "${localizeDynamic(m[1], "ms")}"`,
  ],
  [
    /^Workforce task created: "(.+)"$/,
    (m) => `Tugas tenaga kerja dicipta: "${localizeDynamic(m[1], "ms")}"`,
  ],
  [
    /^Task #(\d+) completed & verified via Ultra5G RFID Gate\. Risk scores recalculated!$/,
    (m) =>
      `Tugas #${m[1]} selesai & disahkan melalui Gerbang RFID Ultra5G. Skor risiko dikira semula!`,
  ],
  [
    /^Task #(\d+) updated to "(.+)"\.$/,
    (m) => `Tugas #${m[1]} dikemas kini kepada "${tr(m[2])}".`,
  ],
  [
    /^Bed-management feed updated for (.+)\. AI re-forecast wheelchair demand\.$/,
    (m) =>
      `Suapan pengurusan katil dikemas kini untuk ${loc(m[1])}. AI meramal semula permintaan kerusi roda.`,
  ],
  [
    /^(.+) reader: movement checked against transfer orders\. See the telemetry bus for the result\.$/,
    (m) =>
      `Pembaca ${loc(m[1])}: pergerakan disemak terhadap pesanan pemindahan. Lihat aktiviti terkini untuk keputusannya.`,
  ],
  [
    /^UHF reader → 5G gateway → surge engine: asset now at (.+)\. AI risk recalculated\.$/,
    (m) =>
      `Pembaca UHF → gerbang 5G → enjin lonjakan: aset kini di ${loc(m[1])}. Risiko AI dikira semula.`,
  ],
];

/**
 * Localizes server-generated sentences (forecasts, recommendations, activity
 * events, notifications). Known sentences are translated in full; anything
 * without a template is returned in its original English rather than being
 * partially translated.
 */
export function localizeDynamic(text: string, lang: Lang): string {
  if (lang !== "ms" || !text) return text;
  const exact = TRANSLATIONS[text];
  if (exact) return exact;
  for (const [pattern, build] of TEMPLATES) {
    const match = text.match(pattern);
    if (match) return build(match);
  }
  return text;
}
