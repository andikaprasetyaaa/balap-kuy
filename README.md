# ASPAL LIAR

3D street racing in Neo-Nusantara, 2099. Race bots alone, or up to 10 people on the same Wi-Fi, on laptops and phones. Everything runs in the browser.

[English](#english) · [Bahasa Indonesia](#bahasa-indonesia)

---

## English

### Start the game

1. Install [Node.js](https://nodejs.org) (LTS, version 18 or newer) on one computer. Only the host needs it.
2. Mac: double-click `MULAI.command`. Windows: double-click `MULAI.bat`. Linux: run `node server.js`.
3. The game opens in your browser. Keep the window with the QR code open while you play.

If macOS blocks the file, open **System Settings → Privacy & Security** and choose **Open Anyway**.

### Play with friends on the same Wi-Fi

1. The host starts the game, picks **Same Wi-Fi race**, then **Create room**.
2. Everyone else scans the QR code with their phone, or types the address shown there into a browser. They don't install anything.
3. The host picks the arena, laps (1 to 20), bots and skills, then starts the race.

If a phone can't open the address:

- Check that it is on the same Wi-Fi as the host, not on mobile data or a guest network.
- Allow the connection if the computer asks. On Windows choose **Private networks**, on a Mac choose **Allow**.
- Some offices and cafés block devices from seeing each other. Turn on a phone hotspot and connect everyone to that.
- If the host computer has several addresses, try the others listed in the window with the QR code.

### Controls

| | Keyboard | Gamepad | Phone |
|---|---|---|---|
| Throttle, brake | W S or ↑ ↓ | RT, LT | automatic, BRAKE |
| Steer | A D or ← → | left stick | slide your left thumb |
| Drift | Space | B or RB | DRIFT |
| Nitro | Shift | A | NITRO |
| Character move | E | Y | colored icon |
| Skill from a box | Q | X | icon next to it |
| Camera, look back | C, B | Back, LB | pause menu |
| Back to the track | R | right stick click | automatic |
| Quick phrases | 1 to 0 | | chat icon |
| Pause, mute, full screen | Esc, M, F | Start | pause icon |

Finding it hard? Set **Settings → Driving assist** to Full. It brakes before corners and keeps you on the road.

### What's in it

- **6 arenas:** Neo Jakarta, Tokyo Wangan, Puncak Touge, Priok Harbor, Bali Coast, Bromo Caldera.
- **12 real cars:** Nissan Skyline GT-R (R34), Toyota Supra RZ, Mazda RX-7 Spirit R, Toyota Sprinter Trueno (AE86), Honda Civic Type R (EK9), Mitsubishi Lancer Evolution IX, BMW M3 CSL, Porsche 911 GT3 RS, Lamborghini Aventador SVJ, Ford Mustang Shelby GT500, Dodge Charger R/T, Nissan GT-R NISMO. All unlocked, with paint, stickers, underglow and license plate.
- **10 crew members,** each with their own stats and signature move, plus 8 skills from boxes on the road.
- **Two languages.** Use the ID / EN switch on the start screen, the main menu or in Settings.
- **7 original songs.**

### Safety

- Family-friendly: no blood, guns or bad language. Players can't type messages to each other, only pick ready-made phrases.
- Records, name and settings stay in each player's browser. The game sends nothing to the internet.
- The game is only for people on your network. Don't open its port to the internet.

### Good to know

- The car bodies are 3D approximations made for this game from published dimensions, not scans or official models.
- Power, torque and weight come from the sources below. These figures are not confirmed by an official source: most 0–100 times and top speeds, the AE86's weight, the Charger's torque, and the dimensions of the GT3 RS, GT500, Charger and GT-R NISMO.
- Car names and brands belong to their makers. That's fine for playing with friends. Before you publish or sell the game, get permission or change the names in `shared/cars.js`.
- The game, its music, arenas and crew are original.

### For developers

There is nothing to build or install. `server.js` serves the files and connects players. `shared/` holds the race rules, used by both the server and the browser. `public/` is the game itself.

| Task | Command |
|---|---|
| Run on another port | `PORT=8080 node server.js` |
| Run the tests | `node --test` |
| Regenerate the music (needs `afconvert` on a Mac, or `ffmpeg`) | `node tools/musik.mjs` |
| Install the character tools | `cd tools/karakter && npm install` |
| Rebuild a character from its sculpt | `node tools/karakter/panggang.mjs raka` |
| Redraw a portrait (needs Google Chrome) | `node tools/potret.mjs raka` |
| Export a solo-only version for any static web host | `node tools/situs.mjs <empty folder>` |

All text is written in Indonesian in the code. The English version is in `public/js/i18n.js`, and `node --test` fails if a translation is missing.

---

## Bahasa Indonesia

### Menyalakan game

1. Pasang [Node.js](https://nodejs.org) (LTS, versi 18 atau lebih baru) di satu komputer. Hanya tuan rumah yang perlu.
2. Mac: klik dua kali `MULAI.command`. Windows: klik dua kali `MULAI.bat`. Linux: jalankan `node server.js`.
3. Game terbuka di browser. Biarkan jendela berisi kode QR tetap terbuka selama main.

Kalau macOS memblokir berkasnya, buka **Pengaturan Sistem → Privasi & Keamanan** lalu pilih **Tetap Buka**.

### Main bareng satu Wi-Fi

1. Tuan rumah menyalakan game, pilih **Main Satu Wi-Fi**, lalu **Buat ruang**.
2. Yang lain scan kode QR pakai HP, atau ketik alamat yang tertera di browser. Tidak perlu memasang apa-apa.
3. Tuan rumah memilih arena, jumlah lap (1 sampai 20), bot, dan skill, lalu memulai balapan.

Kalau HP tidak bisa membuka alamatnya:

- Pastikan HP memakai Wi-Fi yang sama dengan tuan rumah, bukan data seluler atau Wi-Fi tamu.
- Izinkan sambungan kalau komputer bertanya. Di Windows pilih **Jaringan privat**, di Mac pilih **Izinkan**.
- Sebagian kantor dan kafe melarang perangkat saling terhubung. Nyalakan hotspot HP dan sambungkan semua orang ke situ.
- Kalau komputer tuan rumah punya beberapa alamat, coba alamat lain yang tertera di jendela berisi kode QR.

### Kontrol

| | Keyboard | Gamepad | HP |
|---|---|---|---|
| Gas, rem | W S atau ↑ ↓ | RT, LT | otomatis, REM |
| Belok | A D atau ← → | stik kiri | geser jempol kiri |
| Drift | Spasi | B atau RB | DRIFT |
| Nitro | Shift | A | NITRO |
| Jurus karakter | E | Y | ikon berwarna |
| Skill dari kotak | Q | X | ikon di sebelahnya |
| Kamera, lihat belakang | C, B | Back, LB | menu jeda |
| Balik ke lintasan | R | tekan stik kanan | otomatis |
| Celetukan | 1 sampai 0 | | ikon obrolan |
| Jeda, bisu, layar penuh | Esc, M, F | Start | ikon jeda |

Terasa susah? Ubah **Setelan → Bantuan menyetir** ke Penuh. Mobil akan mengerem sebelum tikungan dan ditahan di jalur.

### Isinya

- **6 arena:** Neo Jakarta, Wangan Tokyo, Touge Puncak, Pelabuhan Priok, Pesisir Bali, Kaldera Bromo.
- **12 mobil dunia nyata,** semua terbuka dari awal, lengkap dengan cat, stiker, neon kolong, dan plat nomor. Daftarnya ada di bagian bahasa Inggris.
- **10 karakter** dengan stat dan jurus khas masing-masing, ditambah 8 skill dari kotak di jalan.
- **Dua bahasa.** Tombol ID / EN ada di layar awal, menu utama, dan Setelan.
- **7 lagu orisinal.**

### Keamanan

- Aman untuk keluarga: tanpa darah, senjata api, atau kata kasar. Pemain tidak bisa saling mengetik pesan, hanya memilih celetukan yang tersedia.
- Rekor, nama, dan setelan tersimpan di browser masing-masing. Game ini tidak mengirim apa pun ke internet.
- Game ini hanya untuk orang di jaringanmu. Jangan buka port-nya ke internet.

### Perlu diketahui

- Bentuk mobilnya dibuat khusus untuk game ini, mendekati aslinya berdasarkan dimensi yang dipublikasikan. Bukan hasil pindai atau model resmi.
- Tenaga, torsi, dan bobot diambil dari sumber di bawah. Yang belum bisa dipastikan ke sumber resmi: sebagian besar angka 0–100 dan kecepatan puncak, bobot AE86, torsi Charger, serta dimensi GT3 RS, GT500, Charger, dan GT-R NISMO.
- Nama dan merek mobil adalah milik pabrikannya. Untuk main bareng teman tidak masalah. Sebelum game ini diterbitkan atau dijual, minta izin atau ganti namanya di `shared/cars.js`.
- Game, musik, arena, dan karakternya orisinal.

Perintah untuk pengembang ada di bagian [For developers](#for-developers).

---

## Sources and licenses · Sumber dan lisensi

Car data / Data mobil:
[R34](https://www.nissan-global.com/EN/HERITAGE/280_skyline_gt-r_v-spec_ii.html) ·
[Supra](https://www.carsales.com.au/research/toyota/supra/1997/rz) ·
RX-7 ([1](https://j-garage.com/mazda/rx7fdspec51.html), [2](https://gazoo.com/catalog/maker/MAZDA/RX7/199710/2500960/)) ·
[AE86](https://www.toyota-global.com/company/history_of_toyota/75years/vehicle_lineage/car/id60003763/) ·
[EK9](https://www.auto-data.net/en/honda-civic-type-r-ek9-1.6-185hp-47228) ·
[Evo IX](https://carbaze.com/car-7419/mitsubishi-lancer-evolution-ix-gsr-gh-ct9a) ·
[M3 CSL](https://www.bmwgroup-classic.com/en/models/bmw-classics/product-description-page.ad-1005-1.bmw-m3-csl-e46.html) ·
[GT3 RS](https://newsroom.porsche.com/en/2022/products/porsche-911-gt3-rs-world-premiere-29177.html) ·
[SVJ](https://www.topgear.com/car-reviews/lamborghini/lp-770-4-svj-2dr-isr/spec) ·
[GT500](https://www.encycarpedia.com/ford/20-mustang-shelby-gt500-coupe) ·
[Charger](https://www.ultimatespecs.com/fr/car-specs/Dodge/132370/Dodge-Charger-R-T-(XS29)-1970-426-V8-Hemi-4-speed.html) ·
GT-R NISMO ([1](https://history.nissan.co.jp/ARCHIVES/PDF/GT-R/R35/20230320/gt-r_nismo_specsheet.pdf), [2](https://www.encycarpedia.com/nissan/20-gt-r-nismo-coupe))

Included libraries / Pustaka yang disertakan: [three.js](public/vendor/LICENSE.txt) and [qrcode-generator](public/vendor/LICENSE.txt) (MIT), [ws](server/vendor/LICENSE.txt) (MIT), fonts under the [SIL Open Font License](public/fonts/LICENSE.txt).
