import { count } from 'drizzle-orm';
import { db } from './index.ts';
import {
  badges,
  chatAnalytics,
  lessons,
  materials,
  pickupRequests,
  pickups,
  pointsLedger,
  profiles,
  quizQuestions,
  recyclers,
} from './schema.ts';
import { anonymizeQuestionForAnalytics } from '../lib/kasaRules.ts';
import { KASA_SAMPLE_QA_FLOWS } from '../lib/kasaSamples.ts';

let seedPromise: Promise<void> | null = null;
let seededDone = false;

export async function ensureSeeded(): Promise<void> {
  if (seededDone) return;
  if (seedPromise) {
    await seedPromise;
    return;
  }
  seedPromise = runSeed().finally(() => {
    seedPromise = null;
  });
  await seedPromise;
}

async function ensureKasaAnalyticsSeeded(): Promise<void> {
  const existingAnalytics = await db.select({ value: count() }).from(chatAnalytics);
  if ((existingAnalytics[0]?.value ?? 0) > 0) return;

  const sampleRows = KASA_SAMPLE_QA_FLOWS.map((flow) => ({
    normalizedQuestion: anonymizeQuestionForAnalytics(flow.question),
    role: flow.role,
    language: flow.language,
    screen: flow.screen,
    answered: flow.topic !== 'safety',
    topic: flow.topic,
  }));

  await db.insert(chatAnalytics).values([
    ...sampleRows,
    {
      normalizedQuestion: 'where do old car tyres go in kampala?',
      role: 'household',
      language: 'en',
      screen: 'learn',
      answered: false,
      topic: 'sorting',
    },
    {
      normalizedQuestion: 'how do i recycle broken solar panels?',
      role: 'collector',
      language: 'en',
      screen: 'learn',
      answered: false,
      topic: 'sorting',
    },
  ]);
}

async function runSeed(): Promise<void> {
  const existingProfiles = await db.select({ value: count() }).from(profiles);
  if ((existingProfiles[0]?.value ?? 0) > 0) {
    await ensureKasaAnalyticsSeeded();
    seededDone = true;
    return;
  }

  console.log('Seeding Kasasiro Connect Kampala demo database...');

  // 1. Seed 3 demo role accounts + 3 community residents across Kampala
  const insertedProfiles = await db
    .insert(profiles)
    .values([
      {
        uid: 'demo-household-wandegeya',
        demoKey: 'household',
        fullName: 'Sarah Namukasa',
        email: 'sarah.household@takaconnect.ug',
        phone: '0772104512',
        role: 'household',
        area: 'Wandegeya',
        language: 'en',
        points: 245,
      },
      {
        uid: 'demo-collector-kikoni',
        demoKey: 'collector',
        fullName: 'Moses Kato',
        email: 'moses.collector@takaconnect.ug',
        phone: '0701883210',
        role: 'collector',
        area: 'Kikoni',
        language: 'en',
        points: 390,
      },
      {
        uid: 'demo-recycler-nakawa',
        demoKey: 'recycler',
        fullName: 'Kampala Green Plastics Ltd',
        email: 'operations@kampalagreen.ug',
        phone: '0754991204',
        role: 'recycler',
        area: 'Nakawa',
        language: 'en',
        points: 120,
      },
      {
        uid: 'community-ntinda-grace',
        demoKey: null,
        fullName: 'Grace Nabirye',
        email: 'grace.ntinda@example.ug',
        phone: '0779440123',
        role: 'household',
        area: 'Ntinda',
        language: 'en',
        points: 315,
      },
      {
        uid: 'community-makindye-brian',
        demoKey: null,
        fullName: 'Brian Ssemwogerere',
        email: 'brian.makindye@example.ug',
        phone: '0704312987',
        role: 'household',
        area: 'Makindye',
        language: 'en',
        points: 185,
      },
      {
        uid: 'community-nakawa-amina',
        demoKey: null,
        fullName: 'Amina Nakitto',
        email: 'amina.nakawa@example.ug',
        phone: '0782654321',
        role: 'household',
        area: 'Nakawa',
        language: 'en',
        points: 270,
      },
    ])
    .returning();

  const sarah = insertedProfiles.find((p) => p.demoKey === 'household')!;
  const moses = insertedProfiles.find((p) => p.demoKey === 'collector')!;
  const recyclerUser = insertedProfiles.find((p) => p.demoKey === 'recycler')!;
  const grace = insertedProfiles.find((p) => p.uid === 'community-ntinda-grace')!;
  const brian = insertedProfiles.find((p) => p.uid === 'community-makindye-brian')!;
  const amina = insertedProfiles.find((p) => p.uid === 'community-nakawa-amina')!;

  // 2. Seed 5 Kampala Recyclers & Buying Prices
  const insertedRecyclers = await db
    .insert(recyclers)
    .values([
      {
        ownerProfileId: recyclerUser.id,
        name: 'Kampala Green Plastics Ltd',
        area: 'Nakawa',
        address: 'Plot 14B Ntinda-Nakawa Industrial Link, Nakawa',
        phoneWhatsapp: '256754991204',
        lat: 0.3292,
        lng: 32.6139,
        hours: 'Mon–Sat, 7:30 AM – 6:00 PM',
        description: 'High-volume buyer for sorted clear PET bottles, HDPE jerrycans, and baled cardboard.',
        verified: true,
      },
      {
        ownerProfileId: null,
        name: 'Makerere EcoCycle Hub',
        area: 'Wandegeya',
        address: 'Bombo Road Lane 4, near Wandegeya Market',
        phoneWhatsapp: '256772551109',
        lat: 0.3324,
        lng: 32.5718,
        hours: 'Mon–Sat, 8:00 AM – 5:30 PM',
        description: 'Drop-off depot for students and households in Wandegeya and Makerere.',
        verified: true,
      },
      {
        ownerProfileId: null,
        name: 'Ntinda Urban Compost & Glass Works',
        area: 'Ntinda',
        address: 'Kigobe Road, Behind Ntinda Complex',
        phoneWhatsapp: '256702334411',
        lat: 0.3547,
        lng: 32.6126,
        hours: 'Daily, 8:00 AM – 5:00 PM',
        description: 'Turns kitchen organics into urban garden compost and buys intact glass bottles.',
        verified: true,
      },
      {
        ownerProfileId: null,
        name: 'Makindye Scrap & Metal Yard',
        area: 'Makindye',
        address: 'Salaama Road Junction, Makindye',
        phoneWhatsapp: '256783220099',
        lat: 0.2812,
        lng: 32.5875,
        hours: 'Mon–Sat, 8:00 AM – 6:30 PM',
        description: 'Instant Mobile Money payout for sorted aluminum cans, scrap steel, and copper e-waste.',
        verified: true,
      },
      {
        ownerProfileId: null,
        name: 'Kikoni Clean Recovery Co-op',
        area: 'Kikoni',
        address: 'Sir Apollo Kaggwa Rd, Kikoni',
        phoneWhatsapp: '256701667788',
        lat: 0.3358,
        lng: 32.5594,
        hours: 'Mon–Fri, 8:30 AM – 5:30 PM',
        description: 'Youth-led recovery cooperative buying clean paper, cartons, and sorted plastics.',
        verified: true,
      },
    ])
    .returning();

  const [rNakawa, rWandegeya, rNtinda, rMakindye, rKikoni] = insertedRecyclers;

  await db.insert(materials).values([
    { recyclerId: rNakawa.id, wasteType: 'plastic', pricePerKgUgx: 950, minKg: 5, notes: 'Clear PET & HDPE rinsed, caps removed' },
    { recyclerId: rNakawa.id, wasteType: 'paper', pricePerKgUgx: 450, minKg: 5, notes: 'Dry cardboard boxes & office paper' },
    { recyclerId: rWandegeya.id, wasteType: 'plastic', pricePerKgUgx: 850, minKg: 2, notes: 'Bottles & basins accepted any day' },
    { recyclerId: rWandegeya.id, wasteType: 'paper', pricePerKgUgx: 400, minKg: 3, notes: 'Clean dry paper & exercise books' },
    { recyclerId: rWandegeya.id, wasteType: 'ewaste', pricePerKgUgx: 2400, minKg: 1, notes: 'Old phones, chargers, circuit boards' },
    { recyclerId: rNtinda.id, wasteType: 'organic', pricePerKgUgx: 250, minKg: 5, notes: 'Peelings, market greens, coffee husks' },
    { recyclerId: rNtinda.id, wasteType: 'glass', pricePerKgUgx: 500, minKg: 4, notes: 'Unbroken soda & sauce bottles' },
    { recyclerId: rMakindye.id, wasteType: 'metal', pricePerKgUgx: 1850, minKg: 2, notes: 'Aluminum cans, iron sheets, copper' },
    { recyclerId: rMakindye.id, wasteType: 'ewaste', pricePerKgUgx: 2600, minKg: 1, notes: 'Laptops, cables, motors' },
    { recyclerId: rKikoni.id, wasteType: 'plastic', pricePerKgUgx: 800, minKg: 2, notes: 'Hostel PET bottles & plastic chairs' },
    { recyclerId: rKikoni.id, wasteType: 'glass', pricePerKgUgx: 450, minKg: 3, notes: 'Clean glass jars & bottles' },
  ]);

  // 3. Seed Pickup Requests & Completed Pickups across 5 Kampala areas
  const insertedRequests = await db
    .insert(pickupRequests)
    .values([
      // Open requests for Collector queue
      {
        householdId: sarah.id,
        wasteType: 'plastic',
        estimatedKg: 7.5,
        photoUrl: '',
        area: 'Wandegeya',
        parishNote: 'Near Katanga Stage, green gate compound',
        lat: 0.3316,
        lng: 32.5706,
        preferredTime: 'Morning (8:00 AM – 11:00 AM)',
        isSorted: true,
        status: 'open',
      },
      {
        householdId: grace.id,
        wasteType: 'organic',
        estimatedKg: 14,
        photoUrl: '',
        area: 'Ntinda',
        parishNote: 'Kigowa Rd Lane 2, compost sacks by veranda',
        lat: 0.3562,
        lng: 32.6105,
        preferredTime: 'Midday (11:00 AM – 2:00 PM)',
        isSorted: true,
        status: 'open',
      },
      {
        householdId: brian.id,
        wasteType: 'metal',
        estimatedKg: 9,
        photoUrl: '',
        area: 'Makindye',
        parishNote: 'Behind Shell Luwafu, tied iron & beverage cans',
        lat: 0.2828,
        lng: 32.5892,
        preferredTime: 'Afternoon (2:00 PM – 5:00 PM)',
        isSorted: true,
        status: 'open',
      },
      {
        householdId: amina.id,
        wasteType: 'paper',
        estimatedKg: 11,
        photoUrl: '',
        area: 'Nakawa',
        parishNote: 'MUBS side gate, stacked cartons from small shop',
        lat: 0.3284,
        lng: 32.6152,
        preferredTime: 'Morning (8:00 AM – 11:00 AM)',
        isSorted: true,
        status: 'open',
      },
      // Accepted in-progress request for Moses
      {
        householdId: sarah.id,
        wasteType: 'glass',
        estimatedKg: 6,
        photoUrl: '',
        area: 'Kikoni',
        parishNote: 'Kikoni Zone B, boxed glass bottles',
        lat: 0.3364,
        lng: 32.5608,
        preferredTime: 'Afternoon (2:00 PM – 5:00 PM)',
        isSorted: true,
        status: 'accepted',
      },
      // Completed pickups (seed impact metrics!)
      {
        householdId: sarah.id,
        wasteType: 'plastic',
        estimatedKg: 10,
        photoUrl: '',
        area: 'Wandegeya',
        parishNote: 'Wandegeya Flats Block C',
        lat: 0.3311,
        lng: 32.5699,
        preferredTime: 'Morning (8:00 AM – 11:00 AM)',
        isSorted: true,
        status: 'collected',
      },
      {
        householdId: grace.id,
        wasteType: 'paper',
        estimatedKg: 16,
        photoUrl: '',
        area: 'Ntinda',
        parishNote: 'Ntinda New Market Lane',
        lat: 0.3539,
        lng: 32.6134,
        preferredTime: 'Midday (11:00 AM – 2:00 PM)',
        isSorted: true,
        status: 'collected',
      },
      {
        householdId: brian.id,
        wasteType: 'ewaste',
        estimatedKg: 4.5,
        photoUrl: '',
        area: 'Makindye',
        parishNote: 'Makindye Military Barracks Rd',
        lat: 0.2804,
        lng: 32.5861,
        preferredTime: 'Afternoon (2:00 PM – 5:00 PM)',
        isSorted: true,
        status: 'collected',
      },
      {
        householdId: amina.id,
        wasteType: 'mixed',
        estimatedKg: 12,
        photoUrl: '',
        area: 'Nakawa',
        parishNote: 'Nakawa Market Stall 18',
        lat: 0.3301,
        lng: 32.6122,
        preferredTime: 'Evening (5:00 PM – 7:00 PM)',
        isSorted: false,
        status: 'collected',
      },
    ])
    .returning();

  const acceptedReq = insertedRequests[4];
  const collectedReqs = insertedRequests.slice(5);

  await db.insert(pickups).values([
    {
      requestId: acceptedReq.id,
      collectorId: moses.id,
      recyclerId: rKikoni.id,
      actualKg: null,
      sortedVerified: true,
      pointsAwarded: 0,
      collectorNotes: 'On cargo trike, arriving within 30 mins',
    },
    {
      requestId: collectedReqs[0].id,
      collectorId: moses.id,
      recyclerId: rWandegeya.id,
      actualKg: 11.5,
      sortedVerified: true,
      pointsAwarded: 184,
      collectorNotes: 'Clean rinsed Rwenzori bottles, delivered to Makerere EcoCycle',
      collectedAt: new Date(Date.now() - 1000 * 60 * 60 * 36),
    },
    {
      requestId: collectedReqs[1].id,
      collectorId: moses.id,
      recyclerId: rNakawa.id,
      actualKg: 18.0,
      sortedVerified: true,
      pointsAwarded: 252,
      collectorNotes: 'Dry tied cartons from shop',
      collectedAt: new Date(Date.now() - 1000 * 60 * 60 * 24),
    },
    {
      requestId: collectedReqs[2].id,
      collectorId: moses.id,
      recyclerId: rMakindye.id,
      actualKg: 5.0,
      sortedVerified: true,
      pointsAwarded: 120,
      collectorNotes: 'Broken printers & cables separated safely',
      collectedAt: new Date(Date.now() - 1000 * 60 * 60 * 14),
    },
    {
      requestId: collectedReqs[3].id,
      collectorId: moses.id,
      recyclerId: null,
      actualKg: 11.0,
      sortedVerified: false,
      pointsAwarded: 33,
      collectorNotes: 'Mixed market waste routed to KCCA transfer',
      collectedAt: new Date(Date.now() - 1000 * 60 * 60 * 6),
    },
  ]);

  // 4. Seed Points Ledger history
  await db.insert(pointsLedger).values([
    {
      profileId: sarah.id,
      delta: 184,
      reason: 'Collected 11.5 kg sorted Plastic in Wandegeya',
      category: 'pickup',
      referenceId: String(collectedReqs[0].id),
    },
    {
      profileId: sarah.id,
      delta: 61,
      reason: 'Completed Plastic & Paper sorting lessons',
      category: 'quiz',
      referenceId: 'seed-quiz',
    },
    {
      profileId: moses.id,
      delta: 390,
      reason: 'Verified 4 Kampala pickups & recycler drop-offs',
      category: 'pickup',
      referenceId: 'seed-collector',
    },
    {
      profileId: grace.id,
      delta: 252,
      reason: 'Collected 18.0 kg sorted Paper in Ntinda',
      category: 'pickup',
      referenceId: String(collectedReqs[1].id),
    },
    {
      profileId: grace.id,
      delta: 63,
      reason: 'Quiz bonus: Organic Composting',
      category: 'quiz',
      referenceId: 'seed-quiz',
    },
  ]);

  // 5. Seed Badges
  await db.insert(badges).values([
    {
      code: 'first-bag',
      name: 'First Bag Sorted',
      description: 'Earn your first 50 points from sorting or quizzes.',
      minPoints: 50,
      iconName: 'Sprout',
    },
    {
      code: 'parish-helper',
      name: 'Parish Sorter',
      description: 'Reach 150 points keeping your Kampala parish clean.',
      minPoints: 150,
      iconName: 'Recycle',
    },
    {
      code: 'kampala-guardian',
      name: 'Kampala Guardian',
      description: 'Reach 250 points across pickups and sorting mastery.',
      minPoints: 250,
      iconName: 'Award',
    },
    {
      code: 'zero-waste-leader',
      name: 'Zero-Waste Champion',
      description: 'Reach 500 points as a neighborhood sustainability leader.',
      minPoints: 500,
      iconName: 'Crown',
    },
  ]);

  // 6. Seed 7 Sorting Lessons + Quiz Questions
  const lessonSeeds = [
    {
      slug: 'plastic',
      wasteType: 'plastic',
      title: 'Plastic Bottles & Jerrycans',
      titleLg: 'Obucupa bwa Pulasitiika',
      summary: 'PET water/soda bottles and HDPE jerrycans hold high resale value in Kampala when clean and dry.',
      dos: [
        'Empty all liquids and give bottles a quick rinse',
        'Crush bottles flat and keep caps separated or loose',
        'Keep clean food containers apart from oily polythene (kaveera)',
      ],
      donts: [
        'Never leave leftover juice, cooking oil, or sand inside',
        'Do not burn plastic in the compound (releases toxic dioxins)',
        'Do not mix dirty diapers or medical plastics with PET',
      ],
      whereItGoes: 'Delivered to PET flake washers in Nakawa and Kawempe to become polyester fiber, straps, and new containers.',
      pointsReward: 30,
      sortOrder: 1,
      questions: [
        {
          question: 'Before handing plastic water bottles to a collector, what should you do?',
          options: [
            'Fill them with sand so they weigh more',
            'Empty, rinse briefly, and crush them flat',
            'Burn the labels off outside',
          ],
          correctIndex: 1,
          explanation: 'Clean, empty, crushed bottles fetch top UGX/kg prices and take less space on cargo bikes.',
          pointsReward: 15,
        },
        {
          question: 'Which plastic type earns the highest price at Kampala recyclers?',
          options: [
            'Clean clear PET bottles and HDPE jerrycans',
            'Muddy single-use thin kaveera bags',
            'Mixed plastic with food waste',
          ],
          correctIndex: 0,
          explanation: 'Clear PET bottles and rigid HDPE jerrycans are cleanly shredded and washed for resale.',
          pointsReward: 15,
        },
      ],
    },
    {
      slug: 'paper',
      wasteType: 'paper',
      title: 'Paper & Cardboard Cartons',
      titleLg: 'Empapula n’Ebbokisi',
      summary: 'Dry cartons, office paper, and old school books are recycled into egg trays and packaging board.',
      dos: [
        'Flatten cardboard boxes and tie them in neat dry bundles',
        'Store paper indoors or under shelter away from Kampala rain',
        'Remove plastic tape or food wrappers before bundling',
      ],
      donts: [
        'Never mix greasy pizza boxes or wet market paper',
        'Do not bundle soaked newspapers with clean office paper',
        'Avoid mixing tissue paper or used serviettes',
      ],
      whereItGoes: 'Pulped locally into molded egg trays, toilet tissue cores, and new corrugated boxes.',
      pointsReward: 30,
      sortOrder: 2,
      questions: [
        {
          question: 'What ruins a bundle of cardboard for recycling?',
          options: [
            'Flattening the boxes',
            'Rainwater, cooking oil, or food grease',
            'Tying it with sisal string',
          ],
          correctIndex: 1,
          explanation: 'Wet or oil-stained paper fibers cannot be repulped cleanly.',
          pointsReward: 15,
        },
        {
          question: 'What are recycled cartons commonly turned into in Uganda?',
          options: [
            'Egg trays and new packaging cartons',
            'Glass jars',
            'Plastic jerrycans',
          ],
          correctIndex: 0,
          explanation: 'Local paper mills pulp clean cartons into egg trays and corrugated packaging.',
          pointsReward: 15,
        },
      ],
    },
    {
      slug: 'glass',
      wasteType: 'glass',
      title: 'Glass Bottles & Jars',
      titleLg: 'Endabirwamu n’Eccupa',
      summary: 'Intact glass bottles can be washed and refilled dozens of times, while broken cullet is melted down.',
      dos: [
        'Keep unbroken soda, juice, and sauce bottles upright in a crate or carton',
        'Rinse out sugary residue to keep ants away',
        'Wrap broken glass separately in thick newspaper and label clearly',
      ],
      donts: [
        'Never drop loose broken shards into soft plastic bags (hurts collectors)',
        'Do not mix ceramic plates, mirrors, or lightbulbs with bottle glass',
      ],
      whereItGoes: 'Returned to beverage bottling lines or crushed into cullet for construction aggregate and new glass.',
      pointsReward: 25,
      sortOrder: 3,
      questions: [
        {
          question: 'How should broken glass be packed for pickup?',
          options: [
            'Loose inside a thin plastic bag',
            'Wrapped in thick paper/box and clearly marked so collectors stay safe',
            'Mixed into kitchen food peelings',
          ],
          correctIndex: 1,
          explanation: 'Safe rigid packaging protects collectors from cuts during loading.',
          pointsReward: 15,
        },
        {
          question: 'Which item should NOT go into bottle glass recycling?',
          options: [
            'Clear sauce jar',
            'Broken ceramic mug or mirror',
            'Soda bottle',
          ],
          correctIndex: 1,
          explanation: 'Ceramics and mirrors have different melting points and contaminate glass batches.',
          pointsReward: 10,
        },
      ],
    },
    {
      slug: 'metal',
      wasteType: 'metal',
      title: 'Metal, Cans & Scrap',
      titleLg: 'Ekyuma n’Obukebe',
      summary: 'Aluminum cans, cooking tins, and scrap iron are 100% endlessly recyclable and earn top value per kg.',
      dos: [
        'Rinse tin cans and bend sharp lids inward',
        'Crush aluminum beverage cans to save bag space',
        'Separate aluminum/copper from heavy iron when possible',
      ],
      donts: [
        'Never include pressurized aerosol cans or paint tins with wet paint',
        'Do not mix wet food leftovers into metal sacks',
      ],
      whereItGoes: 'Sent to smelters and foundries in Jinja and Kampala to make construction rebar and new metal parts.',
      pointsReward: 30,
      sortOrder: 4,
      questions: [
        {
          question: 'Why are aluminum cans worth more per kg than most waste?',
          options: [
            'They dissolve in rain',
            'Metal can be melted and reused endlessly without losing strength',
            'They cannot be crushed',
          ],
          correctIndex: 1,
          explanation: 'Recycled aluminum saves up to 95% of the energy needed to make new metal.',
          pointsReward: 15,
        },
        {
          question: 'What safety check should you do with open food tins?',
          options: [
            'Rinse them and tuck sharp lids inward',
            'Leave sharp lids sticking out',
            'Fill them with water',
          ],
          correctIndex: 0,
          explanation: 'Rinsing prevents smells and tucking lids protects collectors.',
          pointsReward: 15,
        },
      ],
    },
    {
      slug: 'organic',
      wasteType: 'organic',
      title: 'Organic & Kitchen Scraps',
      titleLg: 'Ebisasiro by’Emmere',
      summary: 'Matooke peelings, fruit skins, and market greens make up over 60% of Kampala waste—perfect for compost.',
      dos: [
        'Separate matooke, cassava, and vegetable peelings into a covered bucket',
        'Include coffee grounds, eggshells, and dry yard leaves',
        'Request pickup every 2–3 days or compost in a shaded corner',
      ],
      donts: [
        'Never mix plastic bags (kaveera) or bottle caps into organic buckets',
        'Avoid dumping raw meat/bones into small home compost heaps',
      ],
      whereItGoes: 'Converted by Ntinda & Wakiso urban farms into rich organic fertilizer and black-soldier-fly animal feed.',
      pointsReward: 30,
      sortOrder: 5,
      questions: [
        {
          question: 'Why must kaveera plastic bags be kept out of organic peelings?',
          options: [
            'Plastic does not rot and spoils farm compost',
            'Plastic makes compost grow faster',
            'Collectors only take plastic bags',
          ],
          correctIndex: 0,
          explanation: 'Pure organic waste without plastic can immediately become clean soil compost.',
          pointsReward: 15,
        },
        {
          question: 'Roughly how much of Kampala’s household waste is organic material?',
          options: [
            'About 5%',
            'Over 60%',
            'None at all',
          ],
          correctIndex: 1,
          explanation: 'Food peelings and market greens are the largest share of Kampala waste—separating them keeps landfills clean.',
          pointsReward: 15,
        },
      ],
    },
    {
      slug: 'ewaste',
      wasteType: 'ewaste',
      title: 'Electronics (E-Waste)',
      titleLg: 'Ebyuma by’Amasannyalaze',
      summary: 'Broken phones, chargers, radios, and laptops contain valuable copper and gold—plus toxic lead that must stay out of drains.',
      dos: [
        'Store old phones, cables, and chargers in a dry box',
        'Wipe personal data from phones/laptops before handing over',
        'Keep swollen batteries separate from sharp metal parts',
      ],
      donts: [
        'Never throw batteries or circuit boards into charcoal stoves or trash fires',
        'Do not smash CRT screens or fluorescent tubes',
      ],
      whereItGoes: 'Dismantled safely by certified technicians for copper/gold recovery and safe battery disposal.',
      pointsReward: 35,
      sortOrder: 6,
      questions: [
        {
          question: 'What should you never do with old phone batteries or electronics?',
          options: [
            'Keep them dry in a box for an e-waste collector',
            'Burn them or toss them into open drains',
            'Remove personal SIM cards first',
          ],
          correctIndex: 1,
          explanation: 'Burning e-waste releases toxic heavy metals into neighborhood air and soil.',
          pointsReward: 20,
        },
        {
          question: 'Why do specialized recyclers pay high UGX/kg for circuit boards?',
          options: [
            'They contain recoverable copper and precious metals',
            'They can be composted',
            'They are made of paper',
          ],
          correctIndex: 0,
          explanation: 'Circuit boards hold dense copper and trace precious metals.',
          pointsReward: 15,
        },
      ],
    },
    {
      slug: 'hazardous',
      wasteType: 'hazardous',
      title: 'Hazardous & Medical Waste',
      titleLg: 'Ebintu eby’Obulabe',
      summary: 'Expired medicine, syringes, paint tins, and pesticides need isolated handling to protect collectors and water channels.',
      dos: [
        'Seal used sharps/needles inside a puncture-proof plastic bottle with cap screwed tight',
        'Keep leftover chemicals in their original labeled containers',
        'Flag pickup requests as Hazardous so equipped handlers respond',
      ],
      donts: [
        'Never mix needles, bleach, or motor oil with household recyclables',
        'Do not pour used engine oil or pesticides into storm drains',
      ],
      whereItGoes: 'Routed to licensed KCCA / NEMA hazardous treatment facilities rather than standard recycling yards.',
      pointsReward: 25,
      sortOrder: 7,
      questions: [
        {
          question: 'How should household sharps or needles be contained safely?',
          options: [
            'Loose in a paper envelope',
            'Inside a sealed hard plastic bottle clearly labeled Hazardous',
            'Mixed with clear PET recycling',
          ],
          correctIndex: 1,
          explanation: 'A rigid capped container prevents needle-stick injuries for collectors.',
          pointsReward: 15,
        },
        {
          question: 'Where should used motor oil or leftover pesticide go?',
          options: [
            'Down the roadside drainage channel',
            'Kept in a sealed labeled container for hazardous collection',
            'Into organic compost',
          ],
          correctIndex: 1,
          explanation: 'Drains flow directly into Kampala wetlands and Lake Victoria.',
          pointsReward: 10,
        },
      ],
    },
  ];

  for (const item of lessonSeeds) {
    const insertedLesson = await db
      .insert(lessons)
      .values({
        slug: item.slug,
        wasteType: item.wasteType,
        title: item.title,
        titleLg: item.titleLg,
        summary: item.summary,
        dosJson: JSON.stringify(item.dos),
        dontsJson: JSON.stringify(item.donts),
        whereItGoes: item.whereItGoes,
        pointsReward: item.pointsReward,
        sortOrder: item.sortOrder,
      })
      .returning();

    const lessonRow = insertedLesson[0];
    await db.insert(quizQuestions).values(
      item.questions.map((q) => ({
        lessonId: lessonRow.id,
        question: q.question,
        optionsJson: JSON.stringify(q.options),
        correctIndex: q.correctIndex,
        explanation: q.explanation,
        pointsReward: q.pointsReward,
      })),
    );
  }

  await ensureKasaAnalyticsSeeded();
  seededDone = true;
}
