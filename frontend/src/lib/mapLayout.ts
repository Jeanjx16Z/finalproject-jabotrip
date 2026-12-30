/**
 * Posisi stasiun di Peta Lengkap. Ini SKEMA (utara di atas), bukan koordinat geografis, jadi ditata
 * tangan. Stasiun baru di data/ harus ditambahkan di sini; test akan gagal bila ada yang terlewat.
 */
export type Point = [x: number, y: number]
export const MAP_WIDTH = 2960
export const MAP_HEIGHT = 1080

export const POSITIONS = new Map<string, Point>()

/** Deret stasiun berjarak sama mulai dari (x, y). */
function run(mode: string, names: string, [x, y]: Point, [dx, dy]: Point) {
  names.split(',').forEach((name, i) => POSITIONS.set(`${mode}:${name}`, [x + i * dx, y + i * dy]))
}

// KRL Tangerang dan Rangkasbitung (barat)
run('krl', 'Tangerang,Tanah Tinggi,Batu Ceper,Poris,Kalideres,Rawa Buaya,Bojong Indah,Taman Kota,Pesing,Grogol,Duri', [500, 300], [80, 0])
run('krl', 'Rangkasbitung,Citeras,Maja,Cikoya,Tigaraksa,Tenjo,Daru,Cilejit,Parung Panjang,Jatake,Cicayur,Cisauk,Serpong,Rawa Buntu,Sudimara,Jurang Mangu,Pondok Ranji', [80, 760], [64, 0])
run('krl', 'Kebayoran,Palmerah,Tanah Abang', [1170, 680], [65, -80])
// Lingkar Cikarang
run('krl', 'BNI City,Sudirman', [1420, 620], [100, 0])
run('krl', 'Angke,Kampung Bandan', [1420, 100], [430, 0])
run('krl', 'Rajawali,Kemayoran,Pasar Senen,Gang Sentiong,Kramat', [1950, 180], [0, 80])
run('krl', 'Pondok Jati,Jatinegara', [1950, 560], [0, 60])
run('krl', 'Matraman', [1800, 620], [0, 0])
run('krl', 'Klender,Buaran,Klender Baru,Cakung,Kranji,Bekasi,Bekasi Timur,Tambun,Cibitung,Metland Telagamurni,Cikarang', [2050, 620], [80, 0])
// KRL Bogor dan Tanjung Priok
run('krl', 'Jakarta Kota,Jayakarta,Mangga Besar,Sawah Besar,Juanda,Gondangdia,Cikini,Manggarai', [1650, 60], [0, 80])
run('krl', 'Tebet,Cawang,Duren Kalibata', [1650, 700], [0, 80])
run('krl', 'Pasar Minggu Baru,Pasar Minggu,Tanjung Barat,Lenteng Agung,Universitas Pancasila,Universitas Indonesia,Pondok Cina,Depok Baru,Depok,Citayam,Bojonggede,Cilebut,Bogor', [1730, 920], [85, 0])
run('krl', 'Pondok Rajeg,Cibinong,Nambo', [2580, 1010], [90, 0])
run('krl', 'Ancol,Tanjung Priok', [2050, 60], [130, 0])
// MRT
run('mrt', 'Bundaran HI,Dukuh Atas', [1520, 470], [0, 90])
run('mrt', 'Setiabudi,Bendungan Hilir,Istora', [1520, 700], [0, 80])
run('mrt', 'Senayan,ASEAN,Blok M,Blok A,Haji Nawi,Cipete Raya,Fatmawati,Lebak Bulus', [1440, 920], [-80, 0])
// LRT Jakarta
run('lrt', 'Manggarai,Proklamasi', [1700, 570], [50, -55])
run('lrt', 'Matraman,Pramuka', [1800, 460], [80, 0])
run('lrt', 'Rawamangun,Velodrome', [2070, 460], [100, 0])
run('lrt', 'Equestrian,Pulomas', [2260, 390], [0, -70])
run('lrt', 'Boulevard Selatan,Boulevard Utara,Kelapa Gading', [2340, 260], [100, 0])

/** Geser nama stasiun persimpangan agar tidak tertimpa garis. */
export const LABELS = new Map<string, { dx: number; dy: number; anchor: 'start' | 'middle' | 'end' }>([
  ['krl:Manggarai', { dx: -14, dy: 30, anchor: 'end' }],
  ['krl:Sudirman', { dx: -10, dy: 30, anchor: 'end' }],
  ['krl:Jatinegara', { dx: 0, dy: 34, anchor: 'middle' }],
  ['krl:Tanah Abang', { dx: -16, dy: 0, anchor: 'end' }],
  ['krl:Kebayoran', { dx: 14, dy: 14, anchor: 'start' }],
  ['krl:Pondok Ranji', { dx: 0, dy: 32, anchor: 'middle' }],
])
