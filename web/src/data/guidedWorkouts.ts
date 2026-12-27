export type SportId =
  | 'running'
  | 'walking'
  | 'swimming'
  | 'cycling'
  | 'gym'
  | 'bodyweight'
  | 'hiit'
  | 'yoga'
  | 'jumprope'
  | 'sports';

export type LevelId = 'easy' | 'medium' | 'extreme';

export interface GuidedStep {
  name: string;
  durationSeconds: number;
  isRest?: boolean;
  instruction: string;
  guideId?: string;
}

export interface GymGuidedExercise {
  name: string;
  targetSets: number;
  targetReps: number;
  defaultWeightKg: number;
  restSeconds: number;
  guideId?: string;
  tip: string;
}

export interface GuidedLevelPlan {
  id: LevelId;
  label: string;
  badge: string;
  durationMinutes: number;
  estCalories: number;
  recommendedFor: string;
  benefits: string[];
  sideEffects: string[];
  warmup: GuidedStep[];
  main: GuidedStep[];
  cooldown: GuidedStep[];
  gymExercises?: GymGuidedExercise[];
}

export interface GuidedSubMode {
  id: string;
  title: string;
  tag: string;
  description: string;
  isRestMode?: boolean;
  isCustomRoutinePicker?: boolean;
  cardioActivityType?: 'running' | 'walking' | 'cycling' | 'swimming';
  defaultDistanceKm?: number;
  levels: GuidedLevelPlan[];
}

export interface SportCategory {
  id: SportId;
  title: string;
  shortDesc: string;
  subModes: GuidedSubMode[];
}

// Sport-specific warmups & cooldowns (authentic per sport, never one-size-fits-all)
const WARMUP_RUN: GuidedStep[] = [
  {
    name: 'Jalan Cepat & Ayun Lengan',
    durationSeconds: 90,
    instruction: 'Jalan santai lalu cepat sambil mengayunkan bahu dan membuka dada sebelum mulai berlari.',
  },
  {
    name: 'Putar Pergelangan & Naik Tumit',
    durationSeconds: 60,
    instruction: 'Putar engkel kaki kiri dan kanan bergantian, lanjutkan 20 calf raise pelan.',
  },
  {
    name: 'Leg Swing & High Knees Ringan',
    durationSeconds: 90,
    instruction: 'Ayunkan kaki ke depan dan samping sambil menjaga pinggul stabil, lalu angkat lutut ritmis.',
    guideId: 'running-form',
  },
];

const COOLDOWN_RUN: GuidedStep[] = [
  {
    name: 'Jalan Pendinginan Penurun Detak',
    durationSeconds: 120,
    instruction: 'Turunkan kecepatan bertahap menjadi jalan santai sambil mengatur napas hidung dalam.',
  },
  {
    name: 'Peregangan Betis & Hamstring',
    durationSeconds: 90,
    instruction: 'Regangkan tumit ke belakang dan tekuk badan perlahan untuk melemaskan betis dan paha belakang.',
  },
  {
    name: 'Peregangan Paha Depan & Pinggul',
    durationSeconds: 90,
    instruction: 'Tarik punggung kaki ke belakang menempel bokong 30 detik tiap sisi untuk relaksasi kuadrisep.',
  },
];

const WARMUP_SWIM: GuidedStep[] = [
  {
    name: 'Putar Bahu & Lengan Lebar',
    durationSeconds: 90,
    instruction: 'Putar kedua lengan membesar ke depan dan belakang untuk melumasi sendi bahu sebelum masuk kolam.',
  },
  {
    name: 'Peregangan Dada & Punggung Atas',
    durationSeconds: 60,
    instruction: 'Kaitkan tangan di belakang punggung dan busungkan dada 20 detik, lalu dorong ke depan.',
  },
  {
    name: 'Meluncur & Tendangan Kaki Ringan',
    durationSeconds: 90,
    instruction: 'Lakukan 2 lintasan luncuran ringan dengan tendangan flutter pelan untuk adaptasi suhu air.',
    guideId: 'freestyle-swimming',
  },
];

const COOLDOWN_SWIM: GuidedStep[] = [
  {
    name: 'Renang Santai Pelemasan',
    durationSeconds: 120,
    instruction: 'Berenang 2 putaran dengan gaya dada atau punggung sangat pelan untuk menurunkan detak jantung.',
  },
  {
    name: 'Peregangan Bahu & Leher di Tepi Kolam',
    durationSeconds: 90,
    instruction: 'Silangkan lengan di depan dada lalu tahan 25 detik tiap sisi sambil menarik napas teratur.',
  },
];

const WARMUP_CYCLE: GuidedStep[] = [
  {
    name: 'Kayuhan Ringan Kadens Tinggi',
    durationSeconds: 180,
    instruction: 'Mulai mengayuh dengan gigi ringan 75 sampai 85 RPM untuk menghangatkan sendi lutut dan pinggul.',
    guideId: 'cycling-efficiency',
  },
  {
    name: 'Mobilitas Punggung & Bahu di Sadel',
    durationSeconds: 60,
    instruction: 'Rilekskan genggaman setang, putar bahu ringan, dan pastikan lutut sejajar lurus saat mengayuh.',
  },
];

const COOLDOWN_CYCLE: GuidedStep[] = [
  {
    name: 'Kayuhan Sangat Ringan Penutup',
    durationSeconds: 150,
    instruction: 'Turunkan hambatan ke paling ringan selama 2 sampai 3 menit agar aliran darah di kaki lancar.',
  },
  {
    name: 'Peregangan Fleksor Pinggul & Kuadrisep',
    durationSeconds: 90,
    instruction: 'Turun dari sepeda, ambil posisi lunge pelan untuk meregangkan lipat pinggul dan paha depan.',
    guideId: 'walking-lunge',
  },
];

const WARMUP_GYM: GuidedStep[] = [
  {
    name: 'Pemanasan Dinamis & Aktivasi Suhu',
    durationSeconds: 120,
    instruction: 'Jalan cepat di tempat (marching), sepeda statis ringan, atau jumping jack pelan untuk menaikkan suhu tubuh sebelum beban.',
    guideId: 'dynamic-warmup',
  },
  {
    name: 'Mobilitas Bahu, Skapula & Toraks',
    durationSeconds: 90,
    instruction: 'Lakukan arm circle lebar, rotasi torso, atau gerakan huruf Y-T-W untuk menyiapkan sendi bahu dan punggung.',
    guideId: 'dynamic-warmup',
  },
  {
    name: 'Aktivasi Pinggul & Pemanasan Beban Kosong',
    durationSeconds: 90,
    instruction: 'Lakukan 10 squat badan saja serta 1 set ringan gerakan pembuka sebelum beban kerja utama.',
    guideId: 'bodyweight-squat',
  },
];

const COOLDOWN_GYM: GuidedStep[] = [
  {
    name: 'Peregangan Dada & Bahu Depan',
    durationSeconds: 60,
    instruction: 'Tempelkan lengan di bingkai pintu/rak lalu condongkan dada pelan selama 30 detik tiap sisi.',
  },
  {
    name: 'Peregangan Punggung, Pinggul & Paha',
    durationSeconds: 90,
    instruction: 'Lakukan posisi child pose lalu figure-4 stretch untuk melepas ketegangan punggung bawah.',
  },
  {
    name: 'Pernapasan Pemulihan 4-4-6',
    durationSeconds: 60,
    instruction: 'Tarik napas 4 detik, tahan 4 detik, hembuskan pelan 6 detik untuk menenangkan sistem saraf.',
  },
];

const WARMUP_HOME: GuidedStep[] = [
  {
    name: 'Putar Sendi Leher, Bahu & Pinggul',
    durationSeconds: 60,
    instruction: 'Putar perlahan bahu ke belakang 10 kali, pinggul ke kiri dan kanan masing-masing 10 kali.',
    guideId: 'dynamic-warmup',
  },
  {
    name: 'Marching & Jumping Jack Ringan',
    durationSeconds: 90,
    instruction: 'Jalan di tempat sambil angkat lutut, lanjutkan jumping jack atau step jack agar jantung siap.',
    guideId: 'dynamic-warmup',
  },
  {
    name: 'World Greatest Stretch / Lunge Pelan',
    durationSeconds: 60,
    instruction: 'Langkahkan kaki ke depan satu per satu dan putar dada menghadap ke atas secara terkontrol.',
    guideId: 'walking-lunge',
  },
];

const COOLDOWN_HOME: GuidedStep[] = [
  {
    name: 'Peregangan Seluruh Tubuh (Forward Fold)',
    durationSeconds: 60,
    instruction: 'Tekuk badan ke depan perlahan, biarkan punggung dan leher menggantung rileks sambil bernapas dalam.',
  },
  {
    name: 'Child Pose & Peregangan Samping',
    durationSeconds: 90,
    instruction: 'Duduk bertumpu di tumit dengan tangan menjulur ke depan, lalu geser ke kiri dan kanan.',
  },
];

const WARMUP_SPORTS: GuidedStep[] = [
  {
    name: 'Jogging Ringan & Side Shuffle',
    durationSeconds: 120,
    instruction: 'Jogging bolak-balik jarak pendek, lalu melangkah menyamping (shuffle) untuk mengaktifkan lutut dan engkel.',
    guideId: 'running-form',
  },
  {
    name: 'Mobilitas Bahu, Pinggul & Pergelangan Kaki',
    durationSeconds: 90,
    instruction: 'Ayun lengan dan kaki dinamis ke berbagai arah agar terhindar dari keseleo saat gerakan cepat.',
    guideId: 'walking-lunge',
  },
];

const COOLDOWN_SPORTS: GuidedStep[] = [
  {
    name: 'Jalan Pelan Menurunkan Detak Jantung',
    durationSeconds: 120,
    instruction: 'Keliling lapangan berjalan pelan sambil minum air bertahap untuk mengganti keringat.',
  },
  {
    name: 'Peregangan Betis, Hamstring & Bahu',
    durationSeconds: 90,
    instruction: 'Regangkan otot betis, paha belakang, dan bahu lengan dominan minimal 25 detik per sisi.',
  },
];

export const GUIDED_SPORTS: SportCategory[] = [
  {
    id: 'running',
    title: 'Lari',
    shortDesc: 'Jogging, daya tahan kardio, hingga lari interval cepat.',
    subModes: [
      {
        id: 'run-rest',
        title: 'Pemulihan & Jogging Santai (Rest)',
        tag: 'Rest Aktif',
        description: 'Menjaga aliran darah tanpa membebani otot kaki dan sendi lutut.',
        isRestMode: true,
        cardioActivityType: 'running',
        defaultDistanceKm: 2,
        levels: [
          {
            id: 'easy',
            label: 'Easy (Ringan)',
            badge: 'Pemula / Pulih',
            durationMinutes: 20,
            estCalories: 140,
            recommendedFor: 'Cocok di hari pemulihan atau setelah lama tidak berlari.',
            benefits: [
              'Mempercepat pemulihan pegal otot tanpa stres sendi berlebih.',
              'Menjaga kebiasaan gerak harian dan suasana hati lebih segar.',
            ],
            sideEffects: [
              'Pembakaran kalori relatif ringan sehingga kurang optimal untuk defisit agresif.',
              'Tetap hentikan jika muncul nyeri tajam pada lutut atau tulang kering.',
            ],
            warmup: WARMUP_RUN.slice(0, 2),
            main: [
              {
                name: 'Jogging Super Santai Zona Bicara',
                durationSeconds: 600,
                instruction: 'Berlari dengan kecepatan di mana Anda masih bisa mengobrol kalimat penuh tanpa terengah.',
                guideId: 'running-form',
              },
              {
                name: 'Jalan Cepat Campur Napas Dalam',
                durationSeconds: 180,
                isRest: true,
                instruction: 'Turunkan menjadi jalan tegak santai sambil merilekskan bahu dan lengan.',
              },
            ],
            cooldown: COOLDOWN_RUN,
          },
          {
            id: 'medium',
            label: 'Medium (Menengah)',
            badge: 'Pemulihan Teratur',
            durationMinutes: 28,
            estCalories: 210,
            recommendedFor: 'Pelari rutin yang ingin recovery run berjarak 3 km.',
            benefits: [
              'Meningkatkan kapilerisasi otot kaki sehingga lari berikutnya terasa lebih ringan.',
              'Melatih efisiensi langkah di kecepatan rendah.',
            ],
            sideEffects: [
              'Bisa memicu kelelahan ringan jika tidur semalam kurang dari 6 jam.',
              'Gunakan sepatu ber-bantalan empuk agar benturan tetap minimal.',
            ],
            warmup: WARMUP_RUN,
            main: [
              {
                name: 'Lari Pemulihan Ritme Halus',
                durationSeconds: 1080,
                instruction: 'Pertahankan langkah pendek (cadence 165-175), mendarat di tengah telapak kaki.',
                guideId: 'running-form',
              },
            ],
            cooldown: COOLDOWN_RUN,
          },
          {
            id: 'extreme',
            label: 'Extreme (Jarak Pemulihan Panjang)',
            badge: 'Pelari Rutin',
            durationMinutes: 35,
            estCalories: 270,
            recommendedFor: 'Pelari aktif yang terbiasa lari di atas 5 km.',
            benefits: [
              'Menjaga volume lari mingguan sekaligus melatih efisiensi pembakaran lemak.',
              'Memperkuat tendon kaki pada durasi lebih panjang.',
            ],
            sideEffects: [
              'Jika dipaksa melebihi tempo santai, sesi pemulihan berubah menjadi beban latihan.',
              'Memerlukan asupan air dan elektrolit setelah selesai.',
            ],
            warmup: WARMUP_RUN,
            main: [
              {
                name: 'Long Slow Recovery Run',
                durationSeconds: 1440,
                instruction: 'Jaga detak jantung tetap rendah dan jangan mengejar catatan waktu.',
                guideId: 'running-form',
              },
            ],
            cooldown: COOLDOWN_RUN,
          },
        ],
      },
      {
        id: 'run-cardio',
        title: 'Kardio & Daya Tahan (Zona 2)',
        tag: 'Kardio',
        description: 'Meningkatkan kapasitas jantung, paru-paru, dan stamina lari jarak jauh.',
        cardioActivityType: 'running',
        defaultDistanceKm: 4,
        levels: [
          {
            id: 'easy',
            label: 'Easy (Lari-Jalan Pemula)',
            badge: 'Ramah Pemula',
            durationMinutes: 25,
            estCalories: 200,
            recommendedFor: 'Baru mulai lari atau kembali aktif berolahraga.',
            benefits: [
              'Membangun kebugaran jantung tanpa membuat napas tersengal berlebihan.',
              'Risiko cedera betis dan tulang kering sangat rendah.',
            ],
            sideEffects: [
              'Rasa pegal ringan di betis selama 24 jam pertama bagi pemula.',
              'Jangan melompati fase jalan kaki agar sendi beradaptasi.',
            ],
            warmup: WARMUP_RUN,
            main: [
              {
                name: 'Lari Ringan Blok 1',
                durationSeconds: 300,
                instruction: 'Berlari konstan pelan dengan postur tegak menghadap depan.',
                guideId: 'running-form',
              },
              {
                name: 'Jalan Cepat Pemulihan',
                durationSeconds: 120,
                isRest: true,
                instruction: 'Jalan cepat untuk menstabilkan napas sebelum blok lari kedua.',
              },
              {
                name: 'Lari Ringan Blok 2',
                durationSeconds: 300,
                instruction: 'Lanjutkan lari santai dengan ayunan tangan 90 derajat.',
                guideId: 'running-form',
              },
              {
                name: 'Jalan Cepat Penutup',
                durationSeconds: 120,
                isRest: true,
                instruction: 'Transisi pelan sebelum masuk fase pendinginan.',
              },
            ],
            cooldown: COOLDOWN_RUN,
          },
          {
            id: 'medium',
            label: 'Medium (Lari Konstan 4 km)',
            badge: 'Stamina Harian',
            durationMinutes: 35,
            estCalories: 330,
            recommendedFor: 'Pengguna yang sudah kuat lari 20 menit tanpa berhenti.',
            benefits: [
              'Membakar kalori cukup tinggi sekaligus memperkuat otot jantung.',
              'Meningkatkan stamina harian sehingga tidak mudah lelah beraktivitas.',
            ],
            sideEffects: [
              'Kehilangan cairan keringat cukup banyak; wajib minum setelah sesi.',
              'Pegal ringan (DOMS) pada paha dan betis jika dilakukan tanpa pemanasan.',
            ],
            warmup: WARMUP_RUN,
            main: [
              {
                name: 'Lari Zona 2 Stabil',
                durationSeconds: 1380,
                instruction: 'Jaga ritme napas 3 langkah tarik, 3 langkah hembus secara konstan.',
                guideId: 'running-form',
              },
            ],
            cooldown: COOLDOWN_RUN,
          },
          {
            id: 'extreme',
            label: 'Extreme (Endurance 6+ km)',
            badge: 'Tantangan Jarak',
            durationMinutes: 50,
            estCalories: 520,
            recommendedFor: 'Pelari berpengalaman yang mengincar ketahanan jarak menengah.',
            benefits: [
              'Mengoptimalkan penggunaan cadangan energi tubuh dan daya tahan maksimal.',
              'Melatih fokus mental menghadapi rasa lelah di kilometer akhir.',
            ],
            sideEffects: [
              'Tekanan berulang tinggi pada lutut, engkel, dan telapak kaki.',
              'Berisiko dehidrasi dan kelelahan otot 24 sampai 48 jam; sediakan hari Rest setelahnya.',
            ],
            warmup: WARMUP_RUN,
            main: [
              {
                name: 'Endurance Run Tahap Awal',
                durationSeconds: 1200,
                instruction: 'Jaga kecepatan terkendali di 15 menit pertama agar tenaga tidak habis di awal.',
                guideId: 'running-form',
              },
              {
                name: 'Endurance Run Tahap Lanjut',
                durationSeconds: 1140,
                instruction: 'Fokus menjaga postur tubuh tidak membungkuk saat mulai lelah.',
                guideId: 'running-form',
              },
            ],
            cooldown: COOLDOWN_RUN,
          },
        ],
      },
      {
        id: 'run-levelup',
        title: 'Naik Tingkatan (Interval & Kecepatan)',
        tag: 'Naik Tingkatan',
        description: 'Mempercepat pace lari dan mendongkrak VO2 max lewat kombinasi lari cepat & lambat.',
        cardioActivityType: 'running',
        defaultDistanceKm: 4.5,
        levels: [
          {
            id: 'easy',
            label: 'Easy (Stride Ringan)',
            badge: 'Adaptasi Kecepatan',
            durationMinutes: 25,
            estCalories: 240,
            recommendedFor: 'Pelari santai yang ingin mulai melatih kecepatan langkah.',
            benefits: [
              'Melatih kelincahan langkah tanpa kelelahan ekstrem.',
              'Memecah rasa bosan dari lari berkecepatan sama terus menerus.',
            ],
            sideEffects: [
              'Detak jantung naik lebih cepat dari biasanya selama fase cepat.',
              'Hindari sprint paksa bila paha terasa kaku.',
            ],
            warmup: WARMUP_RUN,
            main: [
              {
                name: 'Lari Santai Awal',
                durationSeconds: 300,
                instruction: 'Mulai dengan kecepatan nyaman sebelum akselerasi.',
                guideId: 'running-form',
              },
              {
                name: 'Lari Lebih Cepat (Stride 1)',
                durationSeconds: 45,
                instruction: 'Naikkan kecepatan ke sekitar 75% usaha dengan ayunan tangan tegas.',
                guideId: 'running-form',
              },
              {
                name: 'Jogging Pemulihan 1',
                durationSeconds: 90,
                isRest: true,
                instruction: 'Turunkan kecepatan atau jalan cepat untuk mengatur napas.',
              },
              {
                name: 'Lari Lebih Cepat (Stride 2)',
                durationSeconds: 45,
                instruction: 'Dorong lutut ke depan sedikit lebih tinggi dengan tubuh tegak.',
                guideId: 'running-form',
              },
              {
                name: 'Jogging Pemulihan 2',
                durationSeconds: 90,
                isRest: true,
                instruction: 'Atur kembali detak jantung sebelum blok akhir.',
              },
              {
                name: 'Lari Lebih Cepat (Stride 3)',
                durationSeconds: 45,
                instruction: 'Pertahankan langkah mantap hingga timer selesai.',
                guideId: 'running-form',
              },
            ],
            cooldown: COOLDOWN_RUN,
          },
          {
            id: 'medium',
            label: 'Medium (Fartlek Tempo)',
            badge: 'Peningkat Pace',
            durationMinutes: 35,
            estCalories: 390,
            recommendedFor: 'Ingin menurunkan catatan waktu lari 5 km.',
            benefits: [
              'Meningkatkan ambang laktat sehingga tubuh tahan berlari cepat lebih lama.',
              'Efek afterburn kalori tetap terasa beberapa jam pasca latihan.',
            ],
            sideEffects: [
              'Napas terasa berat dan asam laktat menumpuk di paha.',
              'Hindari dilakukan 2 hari berturut-turut untuk mencegah cedera hamstring.',
            ],
            warmup: WARMUP_RUN,
            main: [
              {
                name: 'Lari Tempo Cepat Blok 1',
                durationSeconds: 240,
                instruction: 'Berlari cepat terkontrol (skala usaha 7 dari 10).',
                guideId: 'running-form',
              },
              {
                name: 'Jogging Ringan Antara',
                durationSeconds: 120,
                isRest: true,
                instruction: 'Jogging pelan sambil menarik napas dalam.',
              },
              {
                name: 'Lari Tempo Cepat Blok 2',
                durationSeconds: 240,
                instruction: 'Jaga irama kaki konsisten tanpa menegangkan bahu.',
                guideId: 'running-form',
              },
              {
                name: 'Jogging Ringan Antara 2',
                durationSeconds: 120,
                isRest: true,
                instruction: 'Siapkan tenaga untuk puncak sesi.',
              },
              {
                name: 'Lari Tempo Cepat Blok 3',
                durationSeconds: 240,
                instruction: 'Kunci fokus hingga akhir blok tempo ketiga.',
                guideId: 'running-form',
              },
            ],
            cooldown: COOLDOWN_RUN,
          },
          {
            id: 'extreme',
            label: 'Extreme (Sprint Interval VO2 Max)',
            badge: 'Intensitas Tinggi',
            durationMinutes: 40,
            estCalories: 510,
            recommendedFor: 'Atlet hobi berpengalaman tanpa keluhan jantung atau lutut.',
            benefits: [
              'Membakar kalori maksimal dalam waktu relatif singkat.',
              'Lonjakan signifikan pada kapasitas kardio maksimal dan tenaga eksplosif.',
            ],
            sideEffects: [
              'Beban tinggi pada hamstring, Achilles, dan sistem kardiovaskular.',
              'Pegal otot berat 48 jam; wajib sediakan hari Rest setelah sesi ini dan jangan paksakan bila pusing.',
            ],
            warmup: WARMUP_RUN,
            main: [
              {
                name: 'Sprint Interval 1',
                durationSeconds: 60,
                instruction: 'Berlari mendekati kecepatan penuh (85 sampai 90% usaha) dengan teknik bersih.',
                guideId: 'running-form',
              },
              {
                name: 'Pemulihan Jalan / Jogging 1',
                durationSeconds: 90,
                isRest: true,
                instruction: 'Turunkan kecepatan dan fokus memulihkan napas.',
              },
              {
                name: 'Sprint Interval 2',
                durationSeconds: 60,
                instruction: 'Pertahankan ayunan lengan bertenaga.',
                guideId: 'running-form',
              },
              {
                name: 'Pemulihan 2',
                durationSeconds: 90,
                isRest: true,
                instruction: 'Berjalan tegak, jangan membungkuk memegang lutut.',
              },
              {
                name: 'Sprint Interval 3',
                durationSeconds: 60,
                instruction: 'Angkat lutut dengan langkah cepat dan ringan.',
                guideId: 'running-form',
              },
              {
                name: 'Pemulihan 3',
                durationSeconds: 90,
                isRest: true,
                instruction: 'Siapkan napas untuk sprint terakhir.',
              },
              {
                name: 'Sprint Interval 4 (Penutup)',
                durationSeconds: 60,
                instruction: 'Habiskan tenaga tersisa dengan kontrol penuh tanpa memaksa langkah terlalu lebar.',
                guideId: 'running-form',
              },
            ],
            cooldown: COOLDOWN_RUN,
          },
        ],
      },
    ],
  },

  {
    id: 'walking',
    title: 'Jalan Cepat & Hiking',
    shortDesc: 'Olahraga paling aman untuk sendi, turun berat badan, dan pemulihan.',
    subModes: [
      {
        id: 'walk-rest',
        title: 'Jalan Santai Pemulihan (Rest)',
        tag: 'Rest Aktif',
        description: 'Langkah rileks luar ruangan untuk penyegaran pikiran dan sirkulasi.',
        isRestMode: true,
        cardioActivityType: 'walking',
        defaultDistanceKm: 2,
        levels: [
          {
            id: 'easy',
            label: 'Easy (Jalan Rileks 15 Menit)',
            badge: 'Semua Usia',
            durationMinutes: 15,
            estCalories: 65,
            recommendedFor: 'Semua orang, terutama saat butuh pelemasan setelah duduk lama.',
            benefits: [
              'Melancarkan pencernaan dan mengurangi kekakuan pinggang.',
              'Nol risiko benturan keras pada lutut atau punggung.',
            ],
            sideEffects: [
              'Hampir tidak ada efek samping fisik berarti.',
              'Gunakan alas kaki yang nyaman agar telapak kaki tidak lecet.',
            ],
            warmup: WARMUP_RUN.slice(0, 2),
            main: [
              {
                name: 'Jalan Santai Ritme Nyaman',
                durationSeconds: 600,
                instruction: 'Berjalan dengan bahu rileks, pandangan lurus ke depan, sambil menikmati udara luar.',
              },
            ],
            cooldown: COOLDOWN_RUN.slice(0, 2),
          },
          {
            id: 'medium',
            label: 'Medium (Jalan 30 Menit Stabil)',
            badge: 'Pemulihan Aktif',
            durationMinutes: 30,
            estCalories: 135,
            recommendedFor: 'Menambah target langkah harian dengan nyaman.',
            benefits: [
              'Menambahkan sekitar 3.000 langkah ke catatan harian.',
              'Membantu menurunkan stres dan memperbaiki kualitas tidur malam.',
            ],
            sideEffects: [
              'Sedikit pegal di telapak kaki jika memakai sandal tipis.',
              'Bawa botol air minum bila cuaca terik.',
            ],
            warmup: WARMUP_RUN.slice(0, 2),
            main: [
              {
                name: 'Jalan Teratur Konsisten',
                durationSeconds: 1380,
                instruction: 'Ayunkan lengan alami mengikuti gerak langkah tanpa membebani leher.',
              },
            ],
            cooldown: COOLDOWN_RUN.slice(0, 2),
          },
          {
            id: 'extreme',
            label: 'Extreme (Jalan Jauh 45 Menit)',
            badge: 'Volume Langkah',
            durationMinutes: 45,
            estCalories: 210,
            recommendedFor: 'Mengejar 5.000+ langkah sekaligus pemulihan otot atas.',
            benefits: [
              'Membantu membakar lemak tubuh secara lembut tanpa rasa lapar berlebih.',
              'Ramah jangka panjang untuk lutut dan pinggul.',
            ],
            sideEffects: [
              'Risiko lecet jari kaki jika kaus kaki atau sepatu kurang pas.',
              'Membutuhkan waktu sekitar 45 menit penuh.',
            ],
            warmup: WARMUP_RUN.slice(0, 2),
            main: [
              {
                name: 'Long Relaxed Walk',
                durationSeconds: 2220,
                instruction: 'Pertahankan kecepatan nyaman dan hindari melangkah terlalu panjang ke depan.',
              },
            ],
            cooldown: COOLDOWN_RUN.slice(0, 2),
          },
        ],
      },
      {
        id: 'walk-cardio',
        title: 'Kardio Jalan Cepat (Brisk Walk)',
        tag: 'Bakar Lemak',
        description: 'Langkah tegas dan cepat untuk zona pembakaran lemak yang aman.',
        cardioActivityType: 'walking',
        defaultDistanceKm: 3.5,
        levels: [
          {
            id: 'easy',
            label: 'Easy (Brisk Walk Pemula)',
            badge: 'Aman Sendi',
            durationMinutes: 20,
            estCalories: 110,
            recommendedFor: 'Pemula atau pengguna dengan berat badan berlebih yang memulai diet.',
            benefits: [
              'Membakar lemak lebih banyak daripada jalan biasa dengan risiko cedera nyaris nol.',
              'Mengurangi rasa lemas karena menjaga stabilitas gula darah.',
            ],
            sideEffects: [
              'Betis bagian depan (shin) bisa terasa sedikit kencang bila terlalu cepat di awal.',
              'Pastikan tumit menyentuh tanah lebih dulu sebelum mendorong dengan ujung kaki.',
            ],
            warmup: WARMUP_RUN.slice(0, 2),
            main: [
              {
                name: 'Jalan Cepat Kontinyu',
                durationSeconds: 900,
                instruction: 'Tekuk siku sekitar 90 derajat, ayunkan cepat agar kecepatan langkah ikut naik.',
              },
            ],
            cooldown: COOLDOWN_RUN,
          },
          {
            id: 'medium',
            label: 'Medium (Power Walk 35 Menit)',
            badge: 'Pembakar Lemak',
            durationMinutes: 35,
            estCalories: 225,
            recommendedFor: 'Menurunkan lemak tubuh secara konsisten.',
            benefits: [
              'Mencapai zona detak jantung optimal pembakaran lemak tanpa membuat kelelahan berat.',
              'Memperkuat otot bokong dan paha belakang secara perlahan.',
            ],
            sideEffects: [
              'Berkeringat cukup deras dan membutuhkan hidrasi memadai.',
              'Otot betis terasa hangat dan sedikit lelah sesudahnya.',
            ],
            warmup: WARMUP_RUN.slice(0, 2),
            main: [
              {
                name: 'Power Walk Tempo Cepat',
                durationSeconds: 1620,
                instruction: 'Jaga kecepatan konstan 5,5 sampai 6 km/jam sambil menjaga perut tetap aktif.',
              },
            ],
            cooldown: COOLDOWN_RUN,
          },
          {
            id: 'extreme',
            label: 'Extreme (Power Walk Tanjakan / Incline)',
            badge: 'Tantangan Tanpa Lari',
            durationMinutes: 45,
            estCalories: 350,
            recommendedFor: 'Ingin pembakaran kalori setara lari namun tetap rendah benturan.',
            benefits: [
              'Membakar kalori tinggi serta membentuk kekuatan paha, betis, dan bokong.',
              'Melatih ketahanan jantung dan paru layaknya naik gunung.',
            ],
            sideEffects: [
              'Pegal cukup terasa di betis dan punggung bawah bila terlalu condong ke depan.',
              'Waspada ketegangan lutut saat menuruni jalur curam.',
            ],
            warmup: WARMUP_RUN,
            main: [
              {
                name: 'Jalan Cepat Rute Tanjakan / Incline',
                durationSeconds: 2100,
                instruction: 'Condongkan tubuh tipis dari pergelangan kaki ke depan dan dorong kuat dengan tumit.',
              },
            ],
            cooldown: COOLDOWN_RUN,
          },
        ],
      },
    ],
  },

  {
    id: 'swimming',
    title: 'Berenang',
    shortDesc: 'Latihan seluruh tubuh nol benturan di kolam untuk otot dan napas.',
    subModes: [
      {
        id: 'swim-rest',
        title: 'Pemulihan di Air (Rest & Terapi)',
        tag: 'Rest Aktif',
        description: 'Gerak renang halus untuk melepas pegal sendi punggung dan bahu.',
        isRestMode: true,
        cardioActivityType: 'swimming',
        defaultDistanceKm: 0.4,
        levels: [
          {
            id: 'easy',
            label: 'Easy (Santai 20 Menit)',
            badge: 'Ramah Sendi',
            durationMinutes: 20,
            estCalories: 130,
            recommendedFor: 'Mengurangi nyeri punggung bawah atau kekakuan habis angkat beban.',
            benefits: [
              'Daya apung air menopang berat badan sehingga tekanan sendi hampir nol.',
              'Memperbaiki mobilitas bahu dan relaksasi napas.',
            ],
            sideEffects: [
              'Mata atau kulit kering karena paparan kaporit; bilas bersih setelah selesai.',
              'Rasa lapar meningkat setelah keluar dari kolam dingin.',
            ],
            warmup: WARMUP_SWIM,
            main: [
              {
                name: 'Renang Santai Gaya Dada / Punggung',
                durationSeconds: 780,
                instruction: 'Berenang pelan dengan fokus meluncur panjang dan membuang napas rata di dalam air.',
                guideId: 'freestyle-swimming',
              },
            ],
            cooldown: COOLDOWN_SWIM,
          },
          {
            id: 'medium',
            label: 'Medium (Terapi & Teknik)',
            badge: 'Kontrol Napas',
            durationMinutes: 30,
            estCalories: 210,
            recommendedFor: 'Melatih teknik meluncur sekaligus memulihkan otot.',
            benefits: [
              'Memperhalus koordinasi kayuhan tangan dan rotasi bahu.',
              'Efek pijatan alami air membantu melancarkan peredaran darah.',
            ],
            sideEffects: [
              'Telinga kemasukan air bila rotasi kepala belum seimbang.',
              'Hindari memaksakan jarak jauh saat bahu terasa pegal.',
            ],
            warmup: WARMUP_SWIM,
            main: [
              {
                name: 'Catch-Up Drill & Gaya Bebas Halus',
                durationSeconds: 1320,
                instruction: 'Lakukan kayuhan panjang dengan jeda meluncur sejenak di setiap tangan.',
                guideId: 'freestyle-swimming',
              },
            ],
            cooldown: COOLDOWN_SWIM,
          },
          {
            id: 'extreme',
            label: 'Extreme (Pemulihan Jarak 1 km Pelan)',
            badge: 'Perenang Aktif',
            durationMinutes: 40,
            estCalories: 300,
            recommendedFor: 'Perenang rutin yang ingin volume berenang santai cukup panjang.',
            benefits: [
              'Meningkatkan kapasitas paru dan kelenturan bahu secara menyeluruh.',
              'Membakar kalori cukup tinggi tanpa dampak tumbukan ke lutut.',
            ],
            sideEffects: [
              'Kelelahan otot bahu depan dan trisep jika teknik menarik air kurang rapi.',
              'Dehidrasi sering tidak terasa di kolam; tetap minum air di pinggir kolam.',
            ],
            warmup: WARMUP_SWIM,
            main: [
              {
                name: 'Continuous Smooth Swim',
                durationSeconds: 1860,
                instruction: 'Jaga irama napas tiap 3 kayuhan dan hindari menendang terlalu keras.',
                guideId: 'freestyle-swimming',
              },
            ],
            cooldown: COOLDOWN_SWIM,
          },
        ],
      },
      {
        id: 'swim-cardio',
        title: 'Kardio & Naik Tingkatan Renang',
        tag: 'Kardio & Sprint',
        description: 'Meningkatkan daya tahan dan kecepatan renang lewat interval lintasan.',
        cardioActivityType: 'swimming',
        defaultDistanceKm: 1.0,
        levels: [
          {
            id: 'easy',
            label: 'Easy (Interval Kolam 50m)',
            badge: 'Pemula Kolam',
            durationMinutes: 25,
            estCalories: 210,
            recommendedFor: 'Sudah bisa berenang 50 meter namun napas masih cepat habis.',
            benefits: [
              'Membiasakan tubuh mengatur napas dengan ritme istirahat cukup.',
              'Melatih punggung atas, dada, dan otot inti sekaligus.',
            ],
            sideEffects: [
              'Napas terasa penuh bila lupa membuang udara di dalam air.',
              'Kram ringan pada telapak kaki jika kurang minum atau pemanasan.',
            ],
            warmup: WARMUP_SWIM,
            main: [
              {
                name: 'Renang 1 Lintasan Nyaman',
                durationSeconds: 120,
                instruction: 'Hembuskan napas perlahan melalui hidung atau mulut selama wajah di dalam air.',
                guideId: 'freestyle-swimming',
              },
              {
                name: 'Istirahat di Dinding Kolam',
                durationSeconds: 45,
                isRest: true,
                instruction: 'Tarik napas 5 hingga 6 kali secara teratur sebelum lanjut.',
              },
              {
                name: 'Ulangi Lintasan Gaya Bebas / Dada',
                durationSeconds: 540,
                instruction: 'Pertahankan kecepatan rata-rata stabil hingga timer berakhir.',
                guideId: 'freestyle-swimming',
              },
            ],
            cooldown: COOLDOWN_SWIM,
          },
          {
            id: 'medium',
            label: 'Medium (Pyramid Stamina)',
            badge: 'Bakar Lemak',
            durationMinutes: 35,
            estCalories: 340,
            recommendedFor: 'Mencari sesi pembakar kalori menyeluruh di kolam renang.',
            benefits: [
              'Kombinasi daya tahan jantung dan pengencangan bahu, punggung, serta perut.',
              'Memperkuat rotasi pinggul saat berenang lebih cepat.',
            ],
            sideEffects: [
              'Bahu cepat lelah jika siku terlalu turun saat menarik air (dropped elbow).',
              'Butuh jeda istirahat minimal 24 jam sebelum sesi beban bahu berat.',
            ],
            warmup: WARMUP_SWIM,
            main: [
              {
                name: 'Set Utama Pace Menengah',
                durationSeconds: 1200,
                instruction: 'Berenang 2 lintasan cepat, istirahat 25 detik di dinding, ulangi berpola.',
                guideId: 'freestyle-swimming',
              },
            ],
            cooldown: COOLDOWN_SWIM,
          },
          {
            id: 'extreme',
            label: 'Extreme (Sprint Kolam & Daya Tahan)',
            badge: 'Performa Tinggi',
            durationMinutes: 45,
            estCalories: 500,
            recommendedFor: 'Perenang mahir yang ingin menembus batas kecepatan dan stamina.',
            benefits: [
              'Pembakaran kalori sangat tinggi per menit dan peningkatan kekuatan kayuhan.',
              'Mengasah kapasitas VO2 max dengan beban sendi minimal.',
            ],
            sideEffects: [
              'Risiko iritasi tendon bahu (swimmer shoulder) jika dipaksa tanpa pemanasan bahu.',
              'Rasa pusing ringan bila terlalu sering menahan napas; bernapaslah tiap 2 atau 3 kayuhan.',
            ],
            warmup: WARMUP_SWIM,
            main: [
              {
                name: 'Blok Sprint 50m Berulang',
                durationSeconds: 900,
                instruction: 'Dorong dinding kuat saat mulai, kayuh bertenaga, lalu ambil napas cepat tiap 2 kayuhan.',
                guideId: 'freestyle-swimming',
              },
              {
                name: 'Istirahat Aktif',
                durationSeconds: 60,
                isRest: true,
                instruction: 'Pegang tepi kolam dan lemaskan lengan.',
              },
              {
                name: 'Finisher Endurance 10 Menit',
                durationSeconds: 600,
                instruction: 'Jaga kecepatan sedang yang konstan sampai selesai.',
                guideId: 'freestyle-swimming',
              },
            ],
            cooldown: COOLDOWN_SWIM,
          },
        ],
      },
    ],
  },

  {
    id: 'cycling',
    title: 'Bersepeda',
    shortDesc: 'Sepeda jalan raya, sepeda santai, maupun sepeda statis gym.',
    subModes: [
      {
        id: 'cycle-rest',
        title: 'Gowes Santai Pemulihan (Rest)',
        tag: 'Rest Aktif',
        description: 'Putaran pedal ringan memperlancar aliran darah kaki tanpa pegal.',
        isRestMode: true,
        cardioActivityType: 'cycling',
        defaultDistanceKm: 6,
        levels: [
          {
            id: 'easy',
            label: 'Easy (20 Menit Ringan)',
            badge: 'Sangat Ringan',
            durationMinutes: 20,
            estCalories: 115,
            recommendedFor: 'Hari istirahat atau melepas ketegangan paha setelah latihan kaki.',
            benefits: [
              'Mengurangi rasa kaku sendi lutut lewat gerakan memutar halus.',
              'Tidak memicu kelelahan otot tambahan.',
            ],
            sideEffects: [
              'Nyeri dudukan jok bagi yang jarang bersepeda.',
              'Periksa tinggi sadel agar lutut tidak terlalu menekuk di titik terbawah.',
            ],
            warmup: WARMUP_CYCLE,
            main: [
              {
                name: 'Spinning Beban Ringan',
                durationSeconds: 660,
                instruction: 'Pertahankan gigi ringan dan kayuh lancar tanpa menekan pedal terlalu keras.',
                guideId: 'cycling-efficiency',
              },
            ],
            cooldown: COOLDOWN_CYCLE,
          },
          {
            id: 'medium',
            label: 'Medium (35 Menit Zona Pemulihan)',
            badge: 'Rutin Nyaman',
            durationMinutes: 35,
            estCalories: 220,
            recommendedFor: 'Menjaga kebugaran kardio di sela hari latihan berat.',
            benefits: [
              'Membakar kalori stabil tanpa menaikkan hormon stres berlebihan.',
              'Aman bagi berat badan di atas rata-rata.',
            ],
            sideEffects: [
              'Kesemutan pada telapak tangan bila terlalu banyak bertumpu di setang.',
              'Leher bisa terasa pegal jika posisi terlalu menunduk.',
            ],
            warmup: WARMUP_CYCLE,
            main: [
              {
                name: 'Gowes Datar Ritme Tetap',
                durationSeconds: 1500,
                instruction: 'Jaga punggung netral, siku sedikit menekuk rileks, dan putar kaki rata 80 RPM.',
                guideId: 'cycling-efficiency',
              },
            ],
            cooldown: COOLDOWN_CYCLE,
          },
          {
            id: 'extreme',
            label: 'Extreme (50 Menit Jarak Jauh Ringan)',
            badge: 'Volume Pemulihan',
            durationMinutes: 50,
            estCalories: 320,
            recommendedFor: 'Pesepeda rutin untuk mempertahankan daya tahan aerobik.',
            benefits: [
              'Membentuk fondasi aerobik kuat sambil tetap ramah terhadap otot.',
              'Menjaga konsistensi mingguan tanpa kelelahan sistem saraf.',
            ],
            sideEffects: [
              'Butuh bekal air minum minimal 500 ml selama di sadel.',
              'Bokong bisa terasa panas tanpa celana ber-padding.',
            ],
            warmup: WARMUP_CYCLE,
            main: [
              {
                name: 'Endurance Light Spin',
                durationSeconds: 2400,
                instruction: 'Tetap di zona bicara ringan meski menghadapi angin atau sedikit miring.',
                guideId: 'cycling-efficiency',
              },
            ],
            cooldown: COOLDOWN_CYCLE,
          },
        ],
      },
      {
        id: 'cycle-cardio',
        title: 'Kardio & Naik Tingkatan Gowes',
        tag: 'Kardio & Tanjakan',
        description: 'Meningkatkan kekuatan paha dan daya tahan napas lewat kadens serta tanjakan.',
        cardioActivityType: 'cycling',
        defaultDistanceKm: 15,
        levels: [
          {
            id: 'easy',
            label: 'Easy (Kadens Ritmis 25 Menit)',
            badge: 'Pemula',
            durationMinutes: 25,
            estCalories: 195,
            recommendedFor: 'Melatih kebugaran jantung di rumah atau jalur datar.',
            benefits: [
              'Meningkatkan kekuatan paha depan dan paru secara progresif.',
              'Risiko cedera engkel minimal.',
            ],
            sideEffects: [
              'Paha terasa hangat selama mengayuh, terutama saat menaikkan beban.',
              'Segera turunkan beban jika lutut bagian depan terasa ngilu.',
            ],
            warmup: WARMUP_CYCLE,
            main: [
              {
                name: 'Interval Kadens Cepat 1 Menit',
                durationSeconds: 900,
                instruction: 'Bergantian: 1 menit kayuh cepat 90 RPM dengan beban sedang, lalu 2 menit santai.',
                guideId: 'cycling-efficiency',
              },
            ],
            cooldown: COOLDOWN_CYCLE,
          },
          {
            id: 'medium',
            label: 'Medium (Simulasi Tanjakan & Tempo)',
            badge: 'Kuatkan Kaki',
            durationMinutes: 40,
            estCalories: 365,
            recommendedFor: 'Membakar lemak maksimal dan memperkuat kayuhan di tanjakan.',
            benefits: [
              'Membentuk otot paha dan bokong sambil memangkas lemak efektif.',
              'Meningkatkan kemampuan pemulihan napas setelah tanjakan.',
            ],
            sideEffects: [
              'Otot kuadrisep terasa terbakar pada sesi berat.',
              'Perlu asupan karbohidrat cukup bila dilakukan lebih dari 45 menit.',
            ],
            warmup: WARMUP_CYCLE,
            main: [
              {
                name: 'Tanjakan Duduk 4 Menit (Blok 1)',
                durationSeconds: 240,
                instruction: 'Naikkan resistansi/gigi agak berat, duduk stabil dan dorong dengan tumit.',
                guideId: 'cycling-efficiency',
              },
              {
                name: 'Pemulihan Kayuh Ringan',
                durationSeconds: 120,
                isRest: true,
                instruction: 'Turunkan gigi ke ringan sambil atur napas.',
              },
              {
                name: 'Tempo Datar Cepat',
                durationSeconds: 600,
                instruction: 'Pertahankan kecepatan tinggi yang konstan.',
                guideId: 'cycling-efficiency',
              },
              {
                name: 'Tanjakan Penutup 4 Menit',
                durationSeconds: 240,
                instruction: 'Jaga putaran tetap halus dan hindari mengayuh dengan bahu ikut goyang.',
                guideId: 'cycling-efficiency',
              },
            ],
            cooldown: COOLDOWN_CYCLE,
          },
          {
            id: 'extreme',
            label: 'Extreme (HIIT Sprint & Power Climb)',
            badge: 'Performa Tinggi',
            durationMinutes: 50,
            estCalories: 560,
            recommendedFor: 'Pesepeda terlatih yang mengejar tenaga maksimal dan defisit besar.',
            benefits: [
              'Membakar ratusan kalori dengan cepat dan meningkatkan daya ledak kaki.',
              'Meningkatkan VO2 max dan ketahanan mental di batas lelah.',
            ],
            sideEffects: [
              'Rasa pegal kuat pada paha hingga keesokan harinya.',
              'Bisa memicu kram otot jika kurang minum atau kurang elektrolit.',
            ],
            warmup: WARMUP_CYCLE,
            main: [
              {
                name: 'Sprint Berdiri/Duduk Maksimal',
                durationSeconds: 45,
                instruction: 'Kayuh sekuat tenaga selama 45 detik dengan kontrol setang penuh.',
                guideId: 'cycling-efficiency',
              },
              {
                name: 'Pemulihan Ringan',
                durationSeconds: 75,
                isRest: true,
                instruction: 'Putar kaki ringan tanpa berhenti total agar kaki tidak kram.',
              },
              {
                name: 'Gelombang Sprint & Tanjakan Berat',
                durationSeconds: 1500,
                instruction: 'Ulangi siklus tanjakan berat dan sprint tiap 3 menit sesuai kemampuan napas.',
                guideId: 'cycling-efficiency',
              },
            ],
            cooldown: COOLDOWN_CYCLE,
          },
        ],
      },
    ],
  },

  {
    id: 'gym',
    title: 'Gym & Angkat Beban',
    shortDesc: 'Membentuk otot, kekuatan beban, mobilitas, atau rutinitas kustom sendiri.',
    subModes: [
      {
        id: 'gym-rest',
        title: 'Pemulihan & Mobilitas Sendi (Rest)',
        tag: 'Rest Aktif',
        description: 'Sesi ringan tanpa beban berat untuk melemaskan otot pasca-latihan gym.',
        isRestMode: true,
        levels: [
          {
            id: 'easy',
            label: 'Easy (Mobilitas Sendi 15 Menit)',
            badge: 'Pulih Total',
            durationMinutes: 15,
            estCalories: 60,
            recommendedFor: 'Hari istirahat di antara jadwal angkat beban berat.',
            benefits: [
              'Mengurangi rasa kaku pada bahu, pinggul, dan punggung bawah.',
              'Meningkatkan rentang gerak agar teknik squat dan bench lebih dalam.',
            ],
            sideEffects: [
              'Tidak membentuk massa otot langsung karena intensitas sangat rendah.',
              'Jangan memaksakan peregangan sampai terasa nyeri tajam.',
            ],
            warmup: WARMUP_GYM.slice(1, 3),
            main: [
              {
                name: 'Cat-Cow & Rotasi Toraks',
                durationSeconds: 180,
                instruction: 'Gerakkan tulang belakang naik turun pelan dan putar dada membuka ke samping.',
              },
              {
                name: 'Mobilitas Pinggul 90/90 & Ankle Stretch',
                durationSeconds: 180,
                instruction: 'Ganti arah pinggul perlahan sambil menjaga punggung tegak.',
                guideId: 'bodyweight-squat',
              },
            ],
            cooldown: COOLDOWN_GYM.slice(2),
          },
          {
            id: 'medium',
            label: 'Medium (Pump Ringan & Koreksi Postur)',
            badge: 'Aliran Darah',
            durationMinutes: 25,
            estCalories: 110,
            recommendedFor: 'Mempercepat pemulihan otot yang sedang terasa pegal ringan.',
            benefits: [
              'Mengalirkan darah kaya nutrisi ke otot tanpa merusak jaringan otot.',
              'Menguatkan otot stabilisator bahu dan perut.',
            ],
            sideEffects: [
              'Tetap batasi beban di bawah 40% kapasitas agar benar-benar berfungsi sebagai pemulihan.',
              'Hindari latihan sampai gagal otot (failure).',
            ],
            warmup: WARMUP_GYM.slice(0, 2),
            main: [
              {
                name: 'Face Pull / Band Pull Ringan (2x15)',
                durationSeconds: 180,
                instruction: 'Tarik pelan menuju dahi dengan beban sangat ringan untuk postur bahu.',
              },
              {
                name: 'Squat Beban Badan Pelan',
                durationSeconds: 180,
                instruction: 'Turun 3 detik secara halus dan tahan sejenak di bawah untuk kelenturan pinggul.',
                guideId: 'bodyweight-squat',
              },
              {
                name: 'Plank Ringan Kontrol Napas',
                durationSeconds: 120,
                instruction: 'Tahan garis tubuh lurus tanpa menahan napas.',
                guideId: 'plank',
              },
            ],
            cooldown: COOLDOWN_GYM,
          },
          {
            id: 'extreme',
            label: 'Extreme (Active Recovery Full Flow 35m)',
            badge: 'Deload Week',
            durationMinutes: 35,
            estCalories: 165,
            recommendedFor: 'Sesi khusus pekan deload setelah berlatih berat berpekan-pekan.',
            benefits: [
              'Memulihkan sistem saraf dan persendian tanpa kehilangan ritme ke gym.',
              'Mengoreksi ketidakseimbangan otot kiri dan kanan.',
            ],
            sideEffects: [
              'Membutuhkan kesadaran menahan ego agar tidak menambah beban terlalu berat.',
              'Hentikan jika ada persendian yang masih bengkak atau nyeri.',
            ],
            warmup: WARMUP_GYM,
            main: [
              {
                name: 'Goblet Squat Ringan Tempo Lambat',
                durationSeconds: 240,
                instruction: 'Gunakan dumbbell ringan dan fokus pada kedalaman serta posisi dada tegak.',
                guideId: 'bodyweight-squat',
              },
              {
                name: 'Push-Up Incline Pelan',
                durationSeconds: 180,
                instruction: 'Dorong teratur dengan kontrol skapula penuh.',
                guideId: 'push-up',
              },
              {
                name: 'Lunge Tanpa Beban & Mobilitas Bahu',
                durationSeconds: 240,
                instruction: 'Langkahkan kaki bergantian secara lembut.',
                guideId: 'walking-lunge',
              },
            ],
            cooldown: COOLDOWN_GYM,
          },
        ],
      },
      {
        id: 'gym-hypertrophy',
        title: 'Bentuk Otot & Naik Beban (Strength)',
        tag: 'Naik Tingkatan',
        description: 'Catat set, repetisi, dan beban (kg) terpandu dari pemanasan hingga pendinginan.',
        levels: [
          {
            id: 'easy',
            label: 'Easy (Full Body Pemula)',
            badge: 'Belajar Teknik',
            durationMinutes: 35,
            estCalories: 210,
            recommendedFor: 'Baru masuk gym atau membangun fondasi gerakan dasar yang aman.',
            benefits: [
              'Melatih seluruh otot besar dengan teknik yang mudah dikuasai.',
              'Meningkatkan kekuatan fungsional dan kepadatan tulang secara aman.',
            ],
            sideEffects: [
              'Pegal otot wajar (DOMS) selama 24 sampai 48 jam di minggu pertama.',
              'Hindari memakai beban maksimal sebelum gerakan stabil.',
            ],
            warmup: WARMUP_GYM,
            main: [],
            gymExercises: [
              {
                name: 'Goblet Squat / Squat',
                targetSets: 3,
                targetReps: 12,
                defaultWeightKg: 10,
                restSeconds: 60,
                guideId: 'bodyweight-squat',
                tip: 'Jaga tumit menapak rata dan lutut searah ujung kaki.',
              },
              {
                name: 'Dumbbell Chest Press / Push-Up',
                targetSets: 3,
                targetReps: 10,
                defaultWeightKg: 12,
                restSeconds: 60,
                guideId: 'push-up',
                tip: 'Siku membentuk sudut 45 derajat terhadap badan, jangan melebar 90 derajat.',
              },
              {
                name: 'Lat Pulldown / Assisted Pull-Up',
                targetSets: 3,
                targetReps: 10,
                defaultWeightKg: 25,
                restSeconds: 60,
                guideId: 'pull-up',
                tip: 'Tarik siku ke bawah arah pinggul, bukan mengayunkan punggung.',
              },
              {
                name: 'Dumbbell Bicep Curl',
                targetSets: 2,
                targetReps: 12,
                defaultWeightKg: 6,
                restSeconds: 45,
                guideId: 'dumbbell-curl',
                tip: 'Kunci siku di samping rusuk tanpa mengayunkan pinggang.',
              },
            ],
            cooldown: COOLDOWN_GYM,
          },
          {
            id: 'medium',
            label: 'Medium (Hipertrofi Progresif)',
            badge: 'Bentuk Otot',
            durationMinutes: 45,
            estCalories: 290,
            recommendedFor: 'Membentuk massa otot dada, punggung, kaki, dan lengan secara seimbang.',
            benefits: [
              'Stimulus pertumbuhan otot optimal dengan volume dan jeda istirahat terukur.',
              'Mendorong kenaikan kekuatan mingguan (progressive overload).',
            ],
            sideEffects: [
              'Memerlukan asupan protein dan tidur 7 sampai 8 jam untuk membangun otot.',
              'Kelelahan lokal pada otot target setelah selesai.',
            ],
            warmup: WARMUP_GYM,
            main: [],
            gymExercises: [
              {
                name: 'Barbell Squat',
                targetSets: 4,
                targetReps: 8,
                defaultWeightKg: 40,
                restSeconds: 90,
                guideId: 'bodyweight-squat',
                tip: 'Kunci otot perut (brace) sebelum turun di setiap repetisi.',
              },
              {
                name: 'Bench Press / Incline Press',
                targetSets: 4,
                targetReps: 10,
                defaultWeightKg: 35,
                restSeconds: 90,
                guideId: 'push-up',
                tip: 'Turunkan beban terkontrol 2 detik lalu dorong meledak ke atas.',
              },
              {
                name: 'Pull-Up / Barbell Row',
                targetSets: 3,
                targetReps: 10,
                defaultWeightKg: 30,
                restSeconds: 75,
                guideId: 'pull-up',
                tip: 'Tahan 1 detik di puncak tarikan agar punggung tengah aktif maksimal.',
              },
              {
                name: 'Walking Lunges (Dumbbell)',
                targetSets: 3,
                targetReps: 12,
                defaultWeightKg: 16,
                restSeconds: 60,
                guideId: 'walking-lunge',
                tip: 'Pertahankan batang tubuh tegak saat melangkah.',
              },
              {
                name: 'Dumbbell Bicep Curl',
                targetSets: 3,
                targetReps: 12,
                defaultWeightKg: 10,
                restSeconds: 60,
                guideId: 'dumbbell-curl',
                tip: 'Turunkan beban perlahan selama 3 detik.',
              },
            ],
            cooldown: COOLDOWN_GYM,
          },
          {
            id: 'extreme',
            label: 'Extreme (Heavy Strength & Superset)',
            badge: 'Beban Maksimal',
            durationMinutes: 60,
            estCalories: 410,
            recommendedFor: 'Pengguna gym berpengalaman yang sudah menguasai teknik compound lift.',
            benefits: [
              'Lonjakan kekuatan otot maksimal serta kepadatan otot menyeluruh.',
              'Membakar kalori tinggi melalui volume angkatan besar.',
            ],
            sideEffects: [
              'Kelelahan sistem saraf pusat dan pegal berat hingga 48 sampai 72 jam.',
              'Risiko cedera pinggang atau bahu lebih tinggi jika postur goyah saat lelah; gunakan spotter/safety pin.',
            ],
            warmup: WARMUP_GYM,
            main: [],
            gymExercises: [
              {
                name: 'Barbell Squat Berat',
                targetSets: 5,
                targetReps: 6,
                defaultWeightKg: 60,
                restSeconds: 120,
                guideId: 'bodyweight-squat',
                tip: 'Istirahat penuh 2 menit antar set dan pasang pin pengaman rak.',
              },
              {
                name: 'Bench Press Berat',
                targetSets: 5,
                targetReps: 6,
                defaultWeightKg: 55,
                restSeconds: 120,
                guideId: 'push-up',
                tip: 'Pastikan kaki menjejak lantai kokoh dan bahu menempel di bangku.',
              },
              {
                name: 'Weighted Pull-Up / Lat Pulldown Berat',
                targetSets: 4,
                targetReps: 8,
                defaultWeightKg: 45,
                restSeconds: 90,
                guideId: 'pull-up',
                tip: 'Rentangkan lengan penuh di bawah tanpa memantul.',
              },
              {
                name: 'Bulgarian / Walking Lunge Berat',
                targetSets: 4,
                targetReps: 10,
                defaultWeightKg: 24,
                restSeconds: 75,
                guideId: 'walking-lunge',
                tip: 'Fokus keseimbangan pinggul dan dorong dari tumit kaki depan.',
              },
              {
                name: 'Dumbbell Bicep Curl Drop Set',
                targetSets: 3,
                targetReps: 12,
                defaultWeightKg: 12,
                restSeconds: 60,
                guideId: 'dumbbell-curl',
                tip: 'Jaga siku tetap diam hingga repetisi terakhir.',
              },
            ],
            cooldown: COOLDOWN_GYM,
          },
        ],
      },
      {
        id: 'gym-cardio',
        title: 'Sirkuit Kardio & Bakar Lemak Gym',
        tag: 'Bakar Lemak',
        description: 'Menggabungkan angkatan ringan jeda singkat untuk memangkas lemak.',
        levels: [
          {
            id: 'easy',
            label: 'Easy (Sirkuit Ringan)',
            badge: 'Pemula',
            durationMinutes: 25,
            estCalories: 190,
            recommendedFor: 'Ingin suasana gym tanpa jeda istirahat membosankan.',
            benefits: [
              'Menjaga otot sekaligus menaikkan pembakaran kalori harian.',
              'Waktu latihan lebih ringkas dan dinamis.',
            ],
            sideEffects: [
              'Napas terasa lebih cepat daripada angkat beban biasa.',
              'Pastikan area sekitar aman sebelum berpindah alat.',
            ],
            warmup: WARMUP_GYM,
            main: [
              {
                name: 'Squat Beban Ringan',
                durationSeconds: 45,
                instruction: 'Squat ritmis 12 sampai 15 repetisi tanpa berhenti.',
                guideId: 'bodyweight-squat',
              },
              {
                name: 'Jeda Transisi',
                durationSeconds: 30,
                isRest: true,
                instruction: 'Atur napas sambil menuju posisi push-up.',
              },
              {
                name: 'Push-Up Incline / Matras',
                durationSeconds: 45,
                instruction: 'Lakukan push-up rapi semampunya tanpa melorotkan pinggul.',
                guideId: 'push-up',
              },
              {
                name: 'Jeda Transisi',
                durationSeconds: 30,
                isRest: true,
                instruction: 'Siapkan dumbbell ringan untuk bicep curl.',
              },
              {
                name: 'Dumbbell Bicep Curl Cepat Terkendali',
                durationSeconds: 45,
                instruction: 'Angkat bergantian atau bersamaan sambil menjaga napas tetap teratur.',
                guideId: 'dumbbell-curl',
              },
              {
                name: 'Plank Stabil',
                durationSeconds: 45,
                instruction: 'Kencangkan perut dan bokong dalam garis lurus.',
                guideId: 'plank',
              },
            ],
            cooldown: COOLDOWN_GYM,
          },
          {
            id: 'medium',
            label: 'Medium (Metabolic Gym Circuit)',
            badge: 'Efektif Pangkas Lemak',
            durationMinutes: 35,
            estCalories: 310,
            recommendedFor: 'Membakar lemak tubuh sekaligus mempertahankan massa otot.',
            benefits: [
              'Pembakaran kalori tinggi + efek metabolik lanjutan setelah latihan.',
              'Melatih ketahanan otot dan paru bersamaan.',
            ],
            sideEffects: [
              'Detak jantung bertahan di zona tinggi; butuh minum teratur.',
              'Pegal ringan di bahu dan paha.',
            ],
            warmup: WARMUP_GYM,
            main: [
              {
                name: 'Walking Lunges Dumbbell',
                durationSeconds: 60,
                instruction: 'Langkahkan kaki bergantian dengan beban sedang selama 1 menit penuh.',
                guideId: 'walking-lunge',
              },
              {
                name: 'Push-Up Standar',
                durationSeconds: 45,
                instruction: 'Lanjutkan langsung tanpa istirahat panjang.',
                guideId: 'push-up',
              },
              {
                name: 'Istirahat Putaran 1',
                durationSeconds: 60,
                isRest: true,
                instruction: 'Minum seteguk air dan atur napas.',
              },
              {
                name: 'Bodyweight Squat Tempo Cepat',
                durationSeconds: 60,
                instruction: 'Dorong kuat melalui tumit dan jaga dada terbuka.',
                guideId: 'bodyweight-squat',
              },
              {
                name: 'Forearm Plank Tahan',
                durationSeconds: 60,
                instruction: 'Kunci posisi plank selama 60 detik penuh.',
                guideId: 'plank',
              },
            ],
            cooldown: COOLDOWN_GYM,
          },
          {
            id: 'extreme',
            label: 'Extreme (Sirkuit Intens Full Body)',
            badge: 'Pembakaran Maksimal',
            durationMinutes: 45,
            estCalories: 460,
            recommendedFor: 'Pengguna terlatih untuk sesi pembakaran lemak intens.',
            benefits: [
              'Menguras cadangan glikogen dengan sangat efisien.',
              'Ketahanan mental dan fisik naik drastis.',
            ],
            sideEffects: [
              'Keringat sangat banyak dan risiko pusing jika perut kosong berlebihan.',
              'Wajib beristirahat cukup dan penuhi hidrasi setelah selesai.',
            ],
            warmup: WARMUP_GYM,
            main: [
              {
                name: 'Squat & Curl Kompleks',
                durationSeconds: 60,
                instruction: 'Squat dalam lalu saat berdiri lanjutkan dengan curl dumbbell.',
                guideId: 'dumbbell-curl',
              },
              {
                name: 'Push-Up Cepat Terkontrol',
                durationSeconds: 50,
                instruction: 'Usahakan tanpa meletakkan lutut ke lantai.',
                guideId: 'push-up',
              },
              {
                name: 'Istirahat Singkat',
                durationSeconds: 30,
                isRest: true,
                instruction: 'Tarik napas dalam melalui hidung.',
              },
              {
                name: 'Lunge Kiri & Kanan',
                durationSeconds: 60,
                instruction: 'Langkah mantap menjaga keseimbangan.',
                guideId: 'walking-lunge',
              },
              {
                name: 'Plank ke Push-Up Hold',
                durationSeconds: 60,
                instruction: 'Jaga pinggul agar tidak goyang ke kiri atau kanan.',
                guideId: 'plank',
              },
            ],
            cooldown: COOLDOWN_GYM,
          },
        ],
      },
      {
        id: 'gym-custom',
        title: 'Rutinitas Kustom Sendiri',
        tag: 'Jadwal Pribadi',
        description: 'Pakai atau buat daftar gerakan gym Anda sendiri lengkap dengan pemanasan & pendinginan.',
        isCustomRoutinePicker: true,
        levels: [
          {
            id: 'medium',
            label: 'Medium (Panduan Kustom Lengkap)',
            badge: 'Jadwal Anda',
            durationMinutes: 40,
            estCalories: 260,
            recommendedFor: 'Menjalankan jadwal latihan pribadi Anda dengan panduan pemanasan dan pendinginan.',
            benefits: [
              'Fleksibel penuh sesuai alat yang tersedia di gym Anda.',
              'Semua set, beban kg, dan rekor pribadi tetap tercatat otomatis.',
            ],
            sideEffects: [
              'Sesuaikan beban dan volume agar tidak melebihi kapasitas pemulihan.',
              'Pastikan jeda istirahat minimal 45 sampai 90 detik antar set.',
            ],
            warmup: WARMUP_GYM,
            main: [],
            gymExercises: [],
            cooldown: COOLDOWN_GYM,
          },
        ],
      },
    ],
  },

  {
    id: 'bodyweight',
    title: 'Latihan di Rumah (Kalistenik)',
    shortDesc: 'Tanpa alat: push-up, squat, lunges, plank, dan progresi kekuatan tubuh.',
    subModes: [
      {
        id: 'bw-rest',
        title: 'Peregangan & Gerak Ringan (Rest)',
        tag: 'Rest Aktif',
        description: 'Mengaktifkan otot tanpa rasa lelah, pas di hari istirahat di rumah.',
        isRestMode: true,
        levels: [
          {
            id: 'easy',
            label: 'Easy (12 Menit Anti-Kaku)',
            badge: 'Di Kamar / Ruang Tamu',
            durationMinutes: 12,
            estCalories: 55,
            recommendedFor: 'Melepas pegal punggung setelah bekerja di depan layar.',
            benefits: [
              'Memperbaiki postur bahu yang membungkuk.',
              'Bisa dilakukan kapan saja tanpa berkeringat deras.',
            ],
            sideEffects: [
              'Nol efek samping cedera jika dilakukan perlahan.',
              'Gunakan matras atau karpet agar lutut nyaman.',
            ],
            warmup: WARMUP_HOME.slice(0, 1),
            main: [
              {
                name: 'Squat Tahan Ringan',
                durationSeconds: 180,
                instruction: 'Squat pelan dangkal 10 kali lalu jalan pelan di tempat.',
                guideId: 'bodyweight-squat',
              },
              {
                name: 'Wall / Incline Push-Up Santai',
                durationSeconds: 150,
                instruction: 'Dorong dinding atau ujung meja dengan lengan lurus untuk melemaskan dada.',
                guideId: 'push-up',
              },
            ],
            cooldown: COOLDOWN_HOME,
          },
          {
            id: 'medium',
            label: 'Medium (Aliran Kalistenik Halus)',
            badge: 'Mobilitas + Core',
            durationMinutes: 20,
            estCalories: 95,
            recommendedFor: 'Menjaga kekuatan dasar tubuh sambil memulihkan otot.',
            benefits: [
              'Menguatkan otot inti dan pinggul dengan lembut.',
              'Melatih keseimbangan tanpa menekan persendian.',
            ],
            sideEffects: [
              'Sedikit hangat di bahu jika posisi plank dipertahankan terlalu lama.',
              'Berhenti apabila pergelangan tangan mulai terasa pegal.',
            ],
            warmup: WARMUP_HOME.slice(0, 2),
            main: [
              {
                name: 'Walking Lunge Pelan',
                durationSeconds: 240,
                instruction: 'Langkahkan kaki bergantian perlahan tanpa hentakan.',
                guideId: 'walking-lunge',
              },
              {
                name: 'Forearm Plank Ringan',
                durationSeconds: 120,
                instruction: 'Bagi menjadi 2 kali 30 detik dengan jeda napas nyaman.',
                guideId: 'plank',
              },
            ],
            cooldown: COOLDOWN_HOME,
          },
          {
            id: 'extreme',
            label: 'Extreme (Flow Kalistenik 30 Menit)',
            badge: 'Kendali Penuh',
            durationMinutes: 30,
            estCalories: 150,
            recommendedFor: 'Hari aktif ringan bagi yang terbiasa berolahraga rutin.',
            benefits: [
              'Meningkatkan mobilitas pinggul dan kekuatan kontrol tempo.',
              'Menjaga metabolisme tetap aktif di hari istirahat.',
            ],
            sideEffects: [
              'Memerlukan kesabaran gerak pelan (tempo kontrol).',
              'Hindari memaksa kedalaman squat jika lutut masih kaku.',
            ],
            warmup: WARMUP_HOME,
            main: [
              {
                name: 'Slow Tempo Squat & Lunge Flow',
                durationSeconds: 480,
                instruction: 'Turun 4 detik, tahan 1 detik, naik 1 detik dengan napas teratur.',
                guideId: 'bodyweight-squat',
              },
              {
                name: 'Plank & Side Stretch',
                durationSeconds: 300,
                instruction: 'Tahan plank lalu selingi dengan istirahat child pose.',
                guideId: 'plank',
              },
            ],
            cooldown: COOLDOWN_HOME,
          },
        ],
      },
      {
        id: 'bw-strength',
        title: 'Naik Tingkatan & Kekuatan Tanpa Alat',
        tag: 'Naik Tingkatan',
        description: 'Membangun kekuatan otot dada, kaki, punggung, dan perut dari nol alat.',
        levels: [
          {
            id: 'easy',
            label: 'Easy (Fondasi di Rumah)',
            badge: 'Pemula',
            durationMinutes: 20,
            estCalories: 135,
            recommendedFor: 'Memulai rutinitas kebugaran dari rumah dalam ruang 2x2 meter.',
            benefits: [
              'Melatih semua kelompok otot utama dalam 20 menit.',
              'Membangun konsistensi tanpa butuh keanggotaan gym.',
            ],
            sideEffects: [
              'Pegal ringan di paha dan dada keesokan hari.',
              'Jika belum kuat push-up penuh, tekuk lutut menyentuh matras.',
            ],
            warmup: WARMUP_HOME,
            main: [
              {
                name: 'Push-Up Lutut / Standar',
                durationSeconds: 40,
                instruction: 'Turunkan dada mendekati lantai secara terkontrol.',
                guideId: 'push-up',
              },
              {
                name: 'Istirahat Singkat',
                durationSeconds: 20,
                isRest: true,
                instruction: 'Lemas-lemaskan lengan sambil bersiap berdiri.',
              },
              {
                name: 'Bodyweight Squat',
                durationSeconds: 45,
                instruction: 'Dorong panggul ke belakang seakan duduk di kursi.',
                guideId: 'bodyweight-squat',
              },
              {
                name: 'Istirahat Singkat',
                durationSeconds: 20,
                isRest: true,
                instruction: 'Atur napas teratur.',
              },
              {
                name: 'Forearm Plank',
                durationSeconds: 30,
                instruction: 'Tahan posisi sejajar lantai dengan perut terkunci.',
                guideId: 'plank',
              },
            ],
            cooldown: COOLDOWN_HOME,
          },
          {
            id: 'medium',
            label: 'Medium (Kalistenik Penuh 30 Menit)',
            badge: 'Kuat & Atletis',
            durationMinutes: 30,
            estCalories: 230,
            recommendedFor: 'Meningkatkan daya tahan otot dan kekencangan badan tanpa alat.',
            benefits: [
              'Meningkatkan kekuatan dorong, kaki, dan stabilitas inti sekaligus.',
              'Membakar lemak lebih tinggi dengan rasio kerja:istirahat aktif.',
            ],
            sideEffects: [
              'Kelelahan lengan dan betis terasa nyata di putaran kedua.',
              'Jangan korbankan bentuk gerakan (pinggang melorot) demi mempercepat hitungan.',
            ],
            warmup: WARMUP_HOME,
            main: [
              {
                name: 'Push-Up Standar Set 1',
                durationSeconds: 45,
                instruction: 'Targetkan 10 sampai 15 repetisi penuh dengan tempo 2-1-1.',
                guideId: 'push-up',
              },
              {
                name: 'Walking Lunges',
                durationSeconds: 50,
                instruction: 'Langkahkan kaki bergantian menjaga keseimbangan lutut.',
                guideId: 'walking-lunge',
              },
              {
                name: 'Istirahat Set',
                durationSeconds: 30,
                isRest: true,
                instruction: 'Tarik napas hidung dalam.',
              },
              {
                name: 'Bodyweight Squat',
                durationSeconds: 50,
                instruction: 'Turun hingga paha sejajar lantai secara konsisten.',
                guideId: 'bodyweight-squat',
              },
              {
                name: 'Forearm Plank 45 Detik',
                durationSeconds: 45,
                instruction: 'Kencangkan perut agar punggung bawah tetap rata.',
                guideId: 'plank',
              },
              {
                name: 'Pull-Up / Superman Back Extension',
                durationSeconds: 45,
                instruction: 'Jika ada palang lakukan pull-up; jika tidak, berbaring tengkurap dan angkat dada pelan.',
                guideId: 'pull-up',
              },
            ],
            cooldown: COOLDOWN_HOME,
          },
          {
            id: 'extreme',
            label: 'Extreme (Progresi Kalistenik Intens)',
            badge: 'Tantangan Kekuatan',
            durationMinutes: 40,
            estCalories: 350,
            recommendedFor: 'Sudah sanggup 20+ push-up standar dan 30+ squat bersih.',
            benefits: [
              'Meningkatkan ketebalan otot tubuh atas dan daya ledak kaki.',
              'Membakar kalori tinggi layaknya kombinasi gym + kardio.',
            ],
            sideEffects: [
              'Pegel otot cukup intens 24 sampai 48 jam dan ketegangan pergelangan tangan.',
              'Sangat dianjurkan mengambil hari Rest setelah sesi ini.',
            ],
            warmup: WARMUP_HOME,
            main: [
              {
                name: 'Push-Up Tempo Lambat + Hold',
                durationSeconds: 60,
                instruction: 'Turun 3 detik, tahan 1 detik dekat lantai, dorong meledak.',
                guideId: 'push-up',
              },
              {
                name: 'Jump Squat / Deep Squat Cepat',
                durationSeconds: 50,
                instruction: 'Mendarat lembut dengan ujung kaki diikuti tekukan lutut.',
                guideId: 'bodyweight-squat',
              },
              {
                name: 'Istirahat Cepat',
                durationSeconds: 25,
                isRest: true,
                instruction: 'Goyang-goyangkan tangan untuk melancarkan aliran darah.',
              },
              {
                name: 'Walking Lunges 1 Menit',
                durationSeconds: 60,
                instruction: 'Jaga ritme tanpa istirahat tengah.',
                guideId: 'walking-lunge',
              },
              {
                name: 'Pull-Up Maksimal / Towel Row',
                durationSeconds: 50,
                instruction: 'Fokus menarik lewat punggung dan siku.',
                guideId: 'pull-up',
              },
              {
                name: 'Plank Penutup 75 Detik',
                durationSeconds: 75,
                instruction: 'Pertahankan postur lurus hingga detik terakhir.',
                guideId: 'plank',
              },
            ],
            cooldown: COOLDOWN_HOME,
          },
        ],
      },
    ],
  },

  {
    id: 'hiit',
    title: 'HIIT & Bakar Lemak',
    shortDesc: 'Latihan interval singkat berdaya bakar kalori tinggi untuk waktu padat.',
    subModes: [
      {
        id: 'hiit-rest',
        title: 'Pemulihan Low-Impact Tanpa Lompat (Rest)',
        tag: 'Rest Aktif',
        description: 'Gerakan ritmis lembut tanpa lompatan untuk memulihkan tubuh sambil tetap hangat.',
        isRestMode: true,
        levels: [
          {
            id: 'easy',
            label: 'Easy (12 Menit Low-Impact)',
            badge: 'Aman Tetangga / Lutut',
            durationMinutes: 12,
            estCalories: 80,
            recommendedFor: 'Hari pemulihan atau di apartemen agar lantai tidak berisik.',
            benefits: [
              'Melancarkan peredaran darah tanpa benturan keras pada lutut.',
              'Mengusir kantuk di pagi atau sore hari.',
            ],
            sideEffects: [
              'Intensitas dijaga ringan sehingga hampir tidak menyebabkan kelelahan esok hari.',
              'Tetap buka jendela atau nyalakan kipas agar sirkulasi udara nyaman.',
            ],
            warmup: WARMUP_HOME.slice(0, 2),
            main: [
              {
                name: 'Step-Touch & Ayun Lengan',
                durationSeconds: 180,
                instruction: 'Melangkah ke kiri dan kanan sambil mengayunkan lengan setinggi bahu.',
                guideId: 'aerobic-gymnastics',
              },
              {
                name: 'Marching & Squat Ringan',
                durationSeconds: 180,
                instruction: 'Jalan di tempat lalu selingi squat dangkal terkontrol.',
                guideId: 'bodyweight-squat',
              },
            ],
            cooldown: COOLDOWN_HOME,
          },
          {
            id: 'medium',
            label: 'Medium (Aliran Kardio Lembut)',
            badge: 'Low Impact',
            durationMinutes: 18,
            estCalories: 130,
            recommendedFor: 'Tetap aktif berkeringat ringan di hari jeda latihan berat.',
            benefits: [
              'Membantu membakar kalori tanpa mengganggu pemulihan otot kaki.',
              'Meningkatkan koordinasi gerak.',
            ],
            sideEffects: [
              'Berkeringat ringan; minumlah air putih sesudahnya.',
              'Hentikan bila ada pusing.',
            ],
            warmup: WARMUP_HOME,
            main: [
              {
                name: 'Step Jack & High March',
                durationSeconds: 240,
                instruction: 'Tanpa melompat, buka satu kaki bergantian sambil mengangkat tangan ke atas.',
                guideId: 'aerobic-gymnastics',
              },
              {
                name: 'Squat & Plank Ringan',
                durationSeconds: 240,
                instruction: 'Gerak pelan teratur menjaga detak jantung di zona ringan.',
                guideId: 'plank',
              },
            ],
            cooldown: COOLDOWN_HOME,
          },
          {
            id: 'extreme',
            label: 'Extreme (Flow Tanpa Lompat 25 Menit)',
            badge: 'Volume Stabil',
            durationMinutes: 25,
            estCalories: 185,
            recommendedFor: 'Mencari pembakaran kalori stabil tanpa risiko hentakan sendi.',
            benefits: [
              'Stamina jantung meningkat tanpa stres berlebih pada tempurung lutut.',
              'Sangat nyaman dilakukan di kamar bersepatu atau alas matras.',
            ],
            sideEffects: [
              'Napas cukup terasa di bagian akhir meskipun tanpa lompat.',
              'Sediakan handuk dan botol minum di dekat Anda.',
            ],
            warmup: WARMUP_HOME,
            main: [
              {
                name: 'Senam Aerobik Low Impact Lanjut',
                durationSeconds: 480,
                instruction: 'Terus bergerak konstan dengan langkah cepat tanpa loncat.',
                guideId: 'aerobic-gymnastics',
              },
              {
                name: 'Lunge Mundur & Plank Stabil',
                durationSeconds: 300,
                instruction: 'Jaga punggung tetap tegak sepanjang blok.',
                guideId: 'walking-lunge',
              },
            ],
            cooldown: COOLDOWN_HOME,
          },
        ],
      },
      {
        id: 'hiit-fatburn',
        title: 'Kardio Metabolik & Tabata (Bakar Lemak)',
        tag: 'Naik Tingkatan',
        description: 'Interval intensitas cepat dengan waktu pendek untuk memacu metabolisme.',
        levels: [
          {
            id: 'easy',
            label: 'Easy (Ekspres 7 Menit Pemula)',
            badge: 'Cepat & Praktis',
            durationMinutes: 12,
            estCalories: 105,
            recommendedFor: 'Pagi hari sebelum kerja atau pemula yang baru mencoba HIIT.',
            benefits: [
              'Menyelesaikan olahraga harian hanya dalam belasan menit termasuk pemanasan.',
              'Meningkatkan kewaspadaan dan pembakaran kalori.',
            ],
            sideEffects: [
              'Detak jantung melonjak cepat di tiap interval 30 detik.',
              'Jangan langsung berbaring selesai sesi; ikuti fase pendinginan.',
            ],
            warmup: WARMUP_HOME.slice(0, 2),
            main: [
              {
                name: 'Jumping Jack Ritmis',
                durationSeconds: 30,
                instruction: 'Lompat buka kaki dan tepuk tangan ringan di atas kepala.',
                guideId: 'aerobic-gymnastics',
              },
              {
                name: 'Istirahat Napas',
                durationSeconds: 20,
                isRest: true,
                instruction: 'Jalan santai di tempat, atur napas.',
              },
              {
                name: 'Bodyweight Squat',
                durationSeconds: 35,
                instruction: 'Squat bersih dan ritmis.',
                guideId: 'bodyweight-squat',
              },
              {
                name: 'Istirahat Napas',
                durationSeconds: 20,
                isRest: true,
                instruction: 'Siapkan posisi tangan di lantai/matras.',
              },
              {
                name: 'Push-Up Lutut / Standar',
                durationSeconds: 30,
                instruction: 'Dorong lantai dengan dada tegap.',
                guideId: 'push-up',
              },
              {
                name: 'Forearm Plank',
                durationSeconds: 30,
                instruction: 'Kunci otot perut hingga bunyi penutup.',
                guideId: 'plank',
              },
            ],
            cooldown: COOLDOWN_HOME,
          },
          {
            id: 'medium',
            label: 'Medium (Tabata Pembakar Lemak 20m)',
            badge: 'Favorit Diet',
            durationMinutes: 20,
            estCalories: 235,
            recommendedFor: 'Fokus turun berat badan dengan jadwal sibuk.',
            benefits: [
              'Pembakaran kalori tinggi + afterburn metabolisme pasca latihan.',
              'Memperkuat kardio sekaligus mengencangkan kaki dan perut.',
            ],
            sideEffects: [
              'Napas terasa cukup berat dan keringat deras.',
              'Hindari dilakukan langsung setelah makan besar (beri jarak minimal 90 menit).',
            ],
            warmup: WARMUP_HOME,
            main: [
              {
                name: 'High Knees / Aerobik Cepat',
                durationSeconds: 40,
                instruction: 'Angkat lutut cepat sambil menjaga ujung kaki mendarat empuk.',
                guideId: 'aerobic-gymnastics',
              },
              {
                name: 'Istirahat Singkat',
                durationSeconds: 20,
                isRest: true,
                instruction: 'Tarik napas hidung dalam.',
              },
              {
                name: 'Squat ke Lunge Bergantian',
                durationSeconds: 45,
                instruction: 'Kombinasikan gerak kaki bawah tanpa henti.',
                guideId: 'walking-lunge',
              },
              {
                name: 'Istirahat Singkat',
                durationSeconds: 20,
                isRest: true,
                instruction: 'Bersiap turun ke matras.',
              },
              {
                name: 'Push-Up Standar',
                durationSeconds: 40,
                instruction: 'Jaga kecepatan konsisten.',
                guideId: 'push-up',
              },
              {
                name: 'Plank Tahan Kuat',
                durationSeconds: 45,
                instruction: 'Jaga bahu tetap di atas siku tanpa melengkungkan pinggang.',
                guideId: 'plank',
              },
            ],
            cooldown: COOLDOWN_HOME,
          },
          {
            id: 'extreme',
            label: 'Extreme (HIIT Eksplosif Maksimal)',
            badge: 'Sangat Intens',
            durationMinutes: 30,
            estCalories: 390,
            recommendedFor: 'Pengguna bugar yang terbiasa latihan interval keras.',
            benefits: [
              'Pembakaran energi maksimal dalam 30 menit tanpa peralatan.',
              'Meningkatkan kekuatan eksplosif, kelincahan, dan kapasitas paru.',
            ],
            sideEffects: [
              'Beban berat di pergelangan kaki, lutut, serta kelelahan hebat sementara.',
              'Waspada mual bila kurang minum atau belum terbiasa; segera tekan Jeda jika kunang-kunang.',
            ],
            warmup: WARMUP_HOME,
            main: [
              {
                name: 'Interval Eksplosif 1: Jumping Jack & High Knees',
                durationSeconds: 50,
                instruction: 'Kecepatan maksimal terkendali 85% kemampuan.',
                guideId: 'aerobic-gymnastics',
              },
              {
                name: 'Istirahat Mini',
                durationSeconds: 15,
                isRest: true,
                instruction: 'Siapkan posisi squat.',
              },
              {
                name: 'Squat Cepat / Jump Squat',
                durationSeconds: 50,
                instruction: 'Mendarat empuk di pangkal jari kaki sebelum langsung turun kembali.',
                guideId: 'bodyweight-squat',
              },
              {
                name: 'Istirahat Mini',
                durationSeconds: 15,
                isRest: true,
                instruction: 'Turun ke posisi push-up.',
              },
              {
                name: 'Push-Up Standar Maksimal',
                durationSeconds: 45,
                instruction: 'Pertahankan garis punggung lurus.',
                guideId: 'push-up',
              },
              {
                name: 'Lunge Cepat & Plank Penutup',
                durationSeconds: 90,
                instruction: 'Kombinasikan 45 detik lunge cepat dengan 45 detik plank statis.',
                guideId: 'plank',
              },
            ],
            cooldown: COOLDOWN_HOME,
          },
        ],
      },
    ],
  },

  {
    id: 'yoga',
    title: 'Yoga & Peregangan',
    shortDesc: 'Kelenturan sendi, postur tulang belakang, pernapasan, hingga power yoga.',
    subModes: [
      {
        id: 'yoga-rest',
        title: 'Pemulihan Penuh & Relaksasi (Rest)',
        tag: 'Rest Total',
        description: 'Menurunkan stres, melepas otot tegang, dan membantu tidur lebih nyenyak.',
        isRestMode: true,
        levels: [
          {
            id: 'easy',
            label: 'Easy (Relaksasi 15 Menit)',
            badge: 'Sebelum Tidur',
            durationMinutes: 15,
            estCalories: 45,
            recommendedFor: 'Sore atau malam hari setelah bekerja keras.',
            benefits: [
              'Menurunkan ketegangan leher, bahu, dan pinggang secara nyata.',
              'Mempersiapkan tubuh masuk ke fase istirahat nyenyak.',
            ],
            sideEffects: [
              'Terasa mengantuk nyaman setelah selesai.',
              'Jangan memaksakan tarikan jika terasa mencubit di sendi.',
            ],
            warmup: WARMUP_HOME.slice(0, 1),
            main: [
              {
                name: 'Cat-Cow & Child Pose',
                durationSeconds: 300,
                instruction: 'Gerakkan tulang belakang selaras dengan tarik dan hembus napas pelan.',
              },
              {
                name: 'Supine Twist & Pernapasan Dalam',
                durationSeconds: 300,
                instruction: 'Berbaring terlentang, jatuhkan kedua lutut ke kiri lalu kanan sambil bahu menempel lantai.',
              },
            ],
            cooldown: COOLDOWN_GYM.slice(2),
          },
          {
            id: 'medium',
            label: 'Medium (Mobilitas Tulang Belakang)',
            badge: 'Postur & Lentur',
            durationMinutes: 25,
            estCalories: 85,
            recommendedFor: 'Mengembalikan kelenturan paha belakang, punggung, dan pinggul.',
            benefits: [
              'Mengurangi keluhan punggung bawah akibat duduk berjam-jam.',
              'Meningkatkan rentang gerak seluruh tubuh.',
            ],
            sideEffects: [
              'Tarikan otot ringan pada hamstring yang kaku adalah hal wajar.',
              'Pakai matras empuk untuk kenyamanan lutut.',
            ],
            warmup: WARMUP_HOME.slice(0, 1),
            main: [
              {
                name: 'Downward Dog & Lunge Stretch',
                durationSeconds: 420,
                instruction: 'Dorong panggul ke atas membentuk huruf V terbalik, lalu langkahkan kaki ke posisi lunge rendah.',
                guideId: 'walking-lunge',
              },
              {
                name: 'Pigeon / Figure-4 Pinggul & Seated Fold',
                durationSeconds: 420,
                instruction: 'Tahan setiap posisi peregangan 45 detik per sisi sambil bernapas tenang.',
              },
            ],
            cooldown: COOLDOWN_GYM.slice(2),
          },
          {
            id: 'extreme',
            label: 'Extreme (Deep Mobility 35 Menit)',
            badge: 'Kelenturan Dalam',
            durationMinutes: 35,
            estCalories: 130,
            recommendedFor: 'Pengguna rutin yang ingin mencapai rentang gerak fleksibilitas penuh.',
            benefits: [
              'Meningkatkan kelenturan pinggul, bahu, dan hamstring secara signifikan.',
              'Melatih ketenangan fokus melalui tahan posisi cukup lama.',
            ],
            sideEffects: [
              'Otot terasa tertarik dalam; hindari memantul-mantulkan badan.',
              'Rasa pegal halus bisa muncul di pangkal paha keesokan harinya.',
            ],
            warmup: WARMUP_HOME.slice(0, 2),
            main: [
              {
                name: 'Deep Squat Hold & Thoracic Open',
                durationSeconds: 420,
                instruction: 'Turun ke squat penuh perlahan dan buka tangan ke atas bergantian.',
                guideId: 'bodyweight-squat',
              },
              {
                name: 'Long Hold Hamstring & Hip Flow',
                durationSeconds: 600,
                instruction: 'Bernapas panjang sambil melemaskan otot secara bertahap.',
              },
            ],
            cooldown: COOLDOWN_GYM.slice(2),
          },
        ],
      },
      {
        id: 'yoga-power',
        title: 'Naik Tingkatan (Power Yoga & Core)',
        tag: 'Naik Tingkatan',
        description: 'Menguji keseimbangan, kekuatan otot inti, serta ketahanan lengan dan paha.',
        levels: [
          {
            id: 'easy',
            label: 'Easy (Vinyasa Dasar)',
            badge: 'Pemula',
            durationMinutes: 20,
            estCalories: 95,
            recommendedFor: 'Belajar transisi pose yoga dengan ritme napas mantap.',
            benefits: [
              'Melatih kekuatan lengan, bahu, dan paha secara lembut.',
              'Meningkatkan kesadaran postur dan keseimbangan tubuh.',
            ],
            sideEffects: [
              'Pergelangan tangan terasa sedikit tegang bila belum terbiasa menahan berat.',
              'Tekuk lutut sedikit jika paha belakang masih kaku.',
            ],
            warmup: WARMUP_HOME.slice(0, 1),
            main: [
              {
                name: 'Alur Warrior I & II',
                durationSeconds: 420,
                instruction: 'Tekuk lutut depan 90 derajat di atas pergelangan kaki sambil rentangkan tangan.',
                guideId: 'walking-lunge',
              },
              {
                name: 'Plank ke Cobra Ringan',
                durationSeconds: 240,
                instruction: 'Turun perlahan ke matras dan angkat dada ringan tanpa menekan pinggang.',
                guideId: 'plank',
              },
            ],
            cooldown: COOLDOWN_HOME,
          },
          {
            id: 'medium',
            label: 'Medium (Core & Balance Flow)',
            badge: 'Kekuatan Inti',
            durationMinutes: 30,
            estCalories: 165,
            recommendedFor: 'Membangun kekuatan core dan stabilitas sendi sekaligus.',
            benefits: [
              'Memperkuat otot perut dalam, punggung, serta paha tanpa beban besi.',
              'Menghasilkan keringat hangat dan tubuh terasa lebih panjang.',
            ],
            sideEffects: [
              'Lengan dan bahu bergetar ringan saat menahan plank transisi.',
              'Jaga napas tetap mengalir, jangan menahan napas.',
            ],
            warmup: WARMUP_HOME.slice(0, 2),
            main: [
              {
                name: 'Chaturanga Flow & Chair Pose',
                durationSeconds: 540,
                instruction: 'Tahan Chair Pose (squat statis) 30 detik lalu alirkan ke plank dan upward dog.',
                guideId: 'push-up',
              },
              {
                name: 'Side Plank & Boat Pose Core',
                durationSeconds: 360,
                instruction: 'Seimbangkan berat tubuh di tangan/siku serta duduk membentuk huruf V.',
                guideId: 'plank',
              },
            ],
            cooldown: COOLDOWN_HOME,
          },
          {
            id: 'extreme',
            label: 'Extreme (Power Yoga Atletis)',
            badge: 'Tantangan Keseimbangan',
            durationMinutes: 40,
            estCalories: 245,
            recommendedFor: 'Pengguna aktif yang ingin melatih kontrol otot dan keseimbangan tinggi.',
            benefits: [
              'Mengembangkan kekuatan isometrik tubuh atas dan kaki secara drastis.',
              'Meningkatkan stabilitas sendi bahu dan pinggul.',
            ],
            sideEffects: [
              'Pegal otot bahu, trisep, dan paha depan selama 24 jam.',
              'Hati-hati pada pergelangan tangan saat melakukan transisi berulang.',
            ],
            warmup: WARMUP_HOME,
            main: [
              {
                name: 'Warrior III & Single-Leg Balance',
                durationSeconds: 600,
                instruction: 'Angkat satu kaki ke belakang sejajar lantai sambil meluruskan badan ke depan.',
                guideId: 'walking-lunge',
              },
              {
                name: 'Power Plank & Slow Push-Up Transition',
                durationSeconds: 600,
                instruction: 'Tahan setiap transisi selama 5 detik penuh dengan otot inti aktif.',
                guideId: 'push-up',
              },
            ],
            cooldown: COOLDOWN_HOME,
          },
        ],
      },
    ],
  },

  {
    id: 'jumprope',
    title: 'Lompat Tali (Skipping)',
    shortDesc: 'Efektif membakar kalori tinggi, koordinasi kaki, dan kelincahan di rumah.',
    subModes: [
      {
        id: 'jr-rest',
        title: 'Koordinasi Ringan Tanpa Beban (Rest)',
        tag: 'Rest Aktif',
        description: 'Langkah dasar berpola dengan banyak jeda untuk kelincahan engkel.',
        isRestMode: true,
        levels: [
          {
            id: 'easy',
            label: 'Easy (Skipping 10 Menit Santai)',
            badge: 'Koordinasi Dasar',
            durationMinutes: 12,
            estCalories: 95,
            recommendedFor: 'Melatih ritme putaran pergelangan tangan dengan intensitas rendah.',
            benefits: [
              'Melatih keseimbangan ringan dan koordinasi tangan-kaki.',
              'Tidak menyebabkan kelelahan sistem saraf.',
            ],
            sideEffects: [
              'Betis bisa sedikit kaku jika mendarat dengan tumit penuh.',
              'Gunakan matras atau sepatu olahraga agar benturan empuk.',
            ],
            warmup: WARMUP_RUN.slice(0, 2),
            main: [
              {
                name: 'Lompat 20 Detik + Istirahat 40 Detik',
                durationSeconds: 420,
                instruction: 'Lompat rendah hanya 2-3 cm dari lantai menggunakan ujung jari kaki, fokus memutar pergelangan tangan.',
              },
            ],
            cooldown: COOLDOWN_RUN.slice(0, 2),
          },
          {
            id: 'medium',
            label: 'Medium (Ritme Halus 18 Menit)',
            badge: 'Pemanasan Kaki',
            durationMinutes: 18,
            estCalories: 155,
            recommendedFor: 'Menjaga kelincahan kaki tanpa mendorong napas ke batas maksimal.',
            benefits: [
              'Meningkatkan kekuatan elastis betis dan kecepatan refleks.',
              'Membakar kalori cukup lumayan di hari pemulihan.',
            ],
            sideEffects: [
              'Pegal ringan di telapak kaki bila dilakukan tanpa alas kaki di lantai keramik.',
              'Istirahat cukup di setiap antar set.',
            ],
            warmup: WARMUP_RUN.slice(0, 2),
            main: [
              {
                name: 'Lompat Bergantian Kaki Kiri-Kanan',
                durationSeconds: 660,
                instruction: 'Gunakan pola boxer step ringan selama 45 detik lalu istirahat 30 detik.',
              },
            ],
            cooldown: COOLDOWN_RUN.slice(0, 2),
          },
          {
            id: 'extreme',
            label: 'Extreme (Flow Skipping 25 Menit)',
            badge: 'Skill & Kontrol',
            durationMinutes: 25,
            estCalories: 220,
            recommendedFor: 'Penggemar skipping untuk melatih ketangkasan variasi langkah.',
            benefits: [
              'Meningkatkan keterampilan koordinasi serta daya tahan otot betis.',
              'Efisien melatih jantung tetap sehat.',
            ],
            sideEffects: [
              'Pengulangan lompatan berdurasi panjang bisa memicu nyeri tulang kering jika jarang latihan.',
              'Hentikan jika tumit terasa nyeri tajam.',
            ],
            warmup: WARMUP_RUN,
            main: [
              {
                name: 'Boxer Step Flow',
                durationSeconds: 960,
                instruction: 'Jaga putaran tali konstan dengan lompatan serendah mungkin.',
              },
            ],
            cooldown: COOLDOWN_RUN,
          },
        ],
      },
      {
        id: 'jr-cardio',
        title: 'Kardio & Naik Tingkatan Skipping',
        tag: 'Bakar Lemak',
        description: 'Interval lompat tali untuk pembakaran lemak cepat dan daya tahan tinggi.',
        levels: [
          {
            id: 'easy',
            label: 'Easy (Interval Pemula)',
            badge: 'Pemula',
            durationMinutes: 15,
            estCalories: 145,
            recommendedFor: 'Baru belajar lompat tali dan ingin membakar kalori di teras/halaman.',
            benefits: [
              'Membakar kalori jauh lebih cepat daripada jalan santai.',
              'Alat sangat ringkas dan bisa dibawa ke mana saja.',
            ],
            sideEffects: [
              'Betis pegal cukup terasa selama 1 sampai 2 hari pertama.',
              'Sering tersangkut tali itu wajar; langsung lanjutkan tanpa frustrasi.',
            ],
            warmup: WARMUP_RUN.slice(0, 2),
            main: [
              {
                name: 'Interval 30s Lompat / 30s Jeda',
                durationSeconds: 600,
                instruction: 'Lompat dengan lutut sedikit menekuk empuk dan jaga siku tetap dekat pinggang.',
              },
            ],
            cooldown: COOLDOWN_RUN,
          },
          {
            id: 'medium',
            label: 'Medium (Bakar Lemak 22 Menit)',
            badge: 'Efektif Pangkas Lemak',
            durationMinutes: 22,
            estCalories: 255,
            recommendedFor: 'Pencarian kalori terbakar cepat saat waktu terbatas.',
            benefits: [
              'Membakar sekitar 11 sampai 13 kalori per menit aktif.',
              'Meningkatkan koordinasi, kelincahan, dan kekuatan otot betis.',
            ],
            sideEffects: [
              'Tekanan terus menerus pada engkel, betis, dan lutut.',
              'Kurang cocok bagi pengguna dengan cedera lutut aktif atau berat badan sangat berlebih.',
            ],
            warmup: WARMUP_RUN,
            main: [
              {
                name: 'Blok Boxer Step & High Knees Skipping',
                durationSeconds: 900,
                instruction: '45 detik lompat cepat bergantian dengan 15 detik tarik napas.',
              },
            ],
            cooldown: COOLDOWN_RUN,
          },
          {
            id: 'extreme',
            label: 'Extreme (Sprint Skipping & Double Under)',
            badge: 'Kardio Maksimal',
            durationMinutes: 30,
            estCalories: 380,
            recommendedFor: 'Atlet atau pengguna terlatih untuk latihan kelincahan maksimal.',
            benefits: [
              'Membakar energi sangat besar serta memacu kekuatan ledak betis dan bahu.',
              'Meningkatkan stamina eksplosif secara menyeluruh.',
            ],
            sideEffects: [
              'Risiko shin splint (nyeri tulang kering) dan kram betis apabila kurang pemanasan.',
              'Bahu cepat pegal karena kecepatan putaran tali tinggi.',
            ],
            warmup: WARMUP_RUN,
            main: [
              {
                name: 'Sprint Skipping Maksimal',
                durationSeconds: 1260,
                instruction: 'Ulangi siklus 40 detik putaran sprint / double-under dengan 20 detik jeda jalan di tempat.',
              },
            ],
            cooldown: COOLDOWN_RUN,
          },
        ],
      },
    ],
  },

  {
    id: 'sports',
    title: 'Olahraga Permainan',
    shortDesc: 'Futsal, Badminton, Basket, Tenis: latihan kelincahan & pemulihan laga.',
    subModes: [
      {
        id: 'sports-rest',
        title: 'Pemulihan Pasca Pertandingan (Rest)',
        tag: 'Rest Aktif',
        description: 'Mengurangi kekakuan paha dan bahu setelah tanding futsal atau badminton.',
        isRestMode: true,
        levels: [
          {
            id: 'easy',
            label: 'Easy (Pelemasan 15 Menit)',
            badge: 'Pasca Tanding',
            durationMinutes: 15,
            estCalories: 60,
            recommendedFor: 'Sehari setelah bertanding agar badan tidak terasa kaku.',
            benefits: [
              'Mengurangi kekakuan pada paha dalam, betis, dan pinggang.',
              'Membantu mencegah cedera kambuhan di pekan berikutnya.',
            ],
            sideEffects: [
              'Jika ada bengkak atau keseleo akut, utamakan kompres es dan istirahat total dahulu.',
              'Gerak dalam jangkauan yang tidak menimbulkan sakit.',
            ],
            warmup: WARMUP_SPORTS.slice(0, 1),
            main: [
              {
                name: 'Jalan Ringan & Putar Pinggul',
                durationSeconds: 240,
                instruction: 'Gerakkan pinggul berputar perlahan serta langkahkan kaki samping pelan.',
              },
              {
                name: 'Lunge Peregangan Lembut',
                durationSeconds: 180,
                instruction: 'Regangkan lipat paha tanpa memaksakan tekanan ke lutut.',
                guideId: 'walking-lunge',
              },
            ],
            cooldown: COOLDOWN_SPORTS,
          },
          {
            id: 'medium',
            label: 'Medium (Mobilitas Kelincahan Ringan)',
            badge: 'Siapkan Sendi',
            durationMinutes: 22,
            estCalories: 105,
            recommendedFor: 'Menjaga kelenturan di antara jadwal latihan rutin atau main mingguan.',
            benefits: [
              'Melumasi pergelangan kaki, lutut, dan bahu.',
              'Menjaga kelincahan gerak menyamping tanpa kelelahan.',
            ],
            sideEffects: [
              'Sedikit pegal di pinggul dalam bila sebelumnya sangat kaku.',
              'Jaga pijakan di permukaan tidak licin.',
            ],
            warmup: WARMUP_SPORTS,
            main: [
              {
                name: 'Side Shuffle Santai & Squat Ringan',
                durationSeconds: 540,
                instruction: 'Geser ke kiri dan kanan dengan posisi lutut sedikit ditekuk rileks.',
                guideId: 'bodyweight-squat',
              },
            ],
            cooldown: COOLDOWN_SPORTS,
          },
          {
            id: 'extreme',
            label: 'Extreme (Flow Pemulihan Pemain 30m)',
            badge: 'Atlet Hobi',
            durationMinutes: 30,
            estCalories: 155,
            recommendedFor: 'Pemain rutin yang berlatih beberapa kali dalam seminggu.',
            benefits: [
              'Mengembalikan ketangkasan serta mempercepat pembuangan rasa pegal.',
              'Menjaga otot stabilisator engkel dan lutut tetap aktif.',
            ],
            sideEffects: [
              'Tetap pertahankan intensitas ringan-sedang agar tidak mengganggu jadwal pertandingan.',
              'Minum elektrolit bila berkeringat banyak.',
            ],
            warmup: WARMUP_SPORTS,
            main: [
              {
                name: 'Shadow Footwork Santai',
                durationSeconds: 720,
                instruction: 'Latih gerak bayangan lapangan tanpa pukulan keras atau kontak fisik.',
                guideId: 'walking-lunge',
              },
            ],
            cooldown: COOLDOWN_SPORTS,
          },
        ],
      },
      {
        id: 'sports-agility',
        title: 'Kardio, Kelincahan & Stamina Lapangan',
        tag: 'Naik Tingkatan',
        description: 'Melatih footwork cepat, perubahan arah mendadak, dan daya tahan tanding.',
        levels: [
          {
            id: 'easy',
            label: 'Easy (Footwork Dasar 20 Menit)',
            badge: 'Keseimbangan',
            durationMinutes: 20,
            estCalories: 150,
            recommendedFor: 'Pemain rekreasional agar napas tidak cepat habis saat main.',
            benefits: [
              'Memperbaiki kecepatan langkah maju, mundur, dan menyamping.',
              'Membantu melindungi lutut dan engkel saat mengerem mendadak.',
            ],
            sideEffects: [
              'Betis dan paha depan terasa cukup bekerja.',
              'Pakai sepatu olahraga lapangan yang memiliki grip baik.',
            ],
            warmup: WARMUP_SPORTS,
            main: [
              {
                name: 'Side Shuffle & Footwork Bayangan',
                durationSeconds: 540,
                instruction: '30 detik bergerak menyamping cepat, 30 detik jalan napas teratur.',
                guideId: 'running-form',
              },
            ],
            cooldown: COOLDOWN_SPORTS,
          },
          {
            id: 'medium',
            label: 'Medium (Agility & Stamina Tanding)',
            badge: 'Tahan Napas',
            durationMinutes: 30,
            estCalories: 280,
            recommendedFor: 'Ingin kuat bermain 2 set penuh atau dua babak tanpa kram.',
            benefits: [
              'Meningkatkan kemampuan pemulihan cepat antar reli atau serangan balik.',
              'Memperkuat paha, bokong, dan bahu.',
            ],
            sideEffects: [
              'Napas terasa sangat terengah saat drill arah mendadak.',
              'Beresiko terkilir jika lantai berdebu atau sepatu sudah aus.',
            ],
            warmup: WARMUP_SPORTS,
            main: [
              {
                name: 'Drill Lari Maju-Mundur & Lunge Samping',
                durationSeconds: 960,
                instruction: 'Simulasikan sprint pendek 3 sampai 5 meter, berhenti stabil di posisi squat rendah, lalu kembali.',
                guideId: 'walking-lunge',
              },
            ],
            cooldown: COOLDOWN_SPORTS,
          },
          {
            id: 'extreme',
            label: 'Extreme (Eksplosivitas & Interval Lapangan)',
            badge: 'Kompetitif',
            durationMinutes: 40,
            estCalories: 430,
            recommendedFor: 'Pemain kompetitif yang membutuhkan kecepatan reaksi dan ketahanan penuh.',
            benefits: [
              'Lonjakan kelincahan, tinggi lompatan, dan ketahanan sprint berulang.',
              'Membakar kalori ekstra tinggi layaknya pertandingan sesungguhnya.',
            ],
            sideEffects: [
              'Beban tinggi di sendi lutut (ACL/meniskus), pinggul, dan Achilles.',
              'Kelelahan otot berat; beri jeda minimal 48 jam sebelum tanding sesungguhnya.',
            ],
            warmup: WARMUP_SPORTS,
            main: [
              {
                name: 'Shuttle Sprint & Explosive Jump Drill',
                durationSeconds: 1380,
                instruction: '40 detik gerak penuh ubah arah dan loncatan, diikuti 20 detik istirahat berdiri.',
                guideId: 'bodyweight-squat',
              },
            ],
            cooldown: COOLDOWN_SPORTS,
          },
        ],
      },
    ],
  },
];

export interface LastGuidedSelection {
  sportId: SportId;
  modeId: string;
  levelId: LevelId;
  title: string;
}

export function resolveGuidedWorkout(
  sportId: SportId,
  modeId: string,
  levelId: LevelId
): { sport: SportCategory; mode: GuidedSubMode; level: GuidedLevelPlan } | null {
  const sport = GUIDED_SPORTS.find((s) => s.id === sportId);
  if (!sport) return null;
  const mode = sport.subModes.find((m) => m.id === modeId) || sport.subModes[0];
  if (!mode) return null;
  const level = mode.levels.find((l) => l.id === levelId) || mode.levels[0];
  if (!level) return null;
  return { sport, mode, level };
}

/**
 * Maps legacy prog-01..prog-12 quick recommendation IDs into our guided workout system.
 */
export function resolveGuidedLaunchFromProgramId(programId: string): {
  sport: SportCategory;
  mode: GuidedSubMode;
  level: GuidedLevelPlan;
} {
  const gymIds = new Set(['prog-05', 'prog-06', 'prog-07', 'prog-08']);
  if (gymIds.has(programId)) {
    return resolveGuidedWorkout('gym', 'gym-cardio', 'medium')!;
  }
  if (programId === 'prog-01') {
    return resolveGuidedWorkout('hiit', 'hiit-fatburn', 'easy')!;
  }
  return resolveGuidedWorkout('hiit', 'hiit-fatburn', 'medium')!;
}
