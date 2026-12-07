/* =========================================================
   Wayabout Bhutan — content
   Signature journeys from the Master Blueprint (Library §5).

   Each journey follows the blueprint's CMS schema:
     slug, title, category (theme), nights, concept, stay,
     tiers  -> accommodation modifier array. usdPerNight / inrPerNight
               are PER NIGHT deltas (blueprint §10B). Leave as null to
               show "on request" until real net rates are agreed.
     baseUsd / baseInr -> base cost. null = "price on request".
     days   -> [title, description, place key]  (place keys -> PLACES)
   ========================================================= */

/* Coordinates used for the route map on each journey page (town / site centres) */
window.PLACES = {
  paro:        { name: 'Paro',            lat: 27.4305, lng: 89.4133 },
  taktsang:    { name: "Tiger's Nest",    lat: 27.4919, lng: 89.3632 },
  thimphu:     { name: 'Thimphu',         lat: 27.4728, lng: 89.639 },
  phajoding:   { name: 'Phajoding',       lat: 27.5006, lng: 89.615 },
  simkota:     { name: 'Simkota',         lat: 27.456, lng: 89.522 },
  dochula:     { name: 'Dochula Pass',    lat: 27.4906, lng: 89.7497 },
  punakha:     { name: 'Punakha',         lat: 27.5823, lng: 89.864 },
  phobjikha:   { name: 'Phobjikha',       lat: 27.4598, lng: 90.1764 },
  trongsa:     { name: 'Trongsa',         lat: 27.4993, lng: 90.5047 },
  bumthang:    { name: 'Bumthang',        lat: 27.5492, lng: 90.7525 },
  tang:        { name: 'Tang Valley',     lat: 27.608, lng: 90.879 },
  mongar:      { name: 'Mongar',          lat: 27.2747, lng: 91.2396 },
  trashigang:  { name: 'Trashigang',      lat: 27.3326, lng: 91.5528 },
  radhi:       { name: 'Radhi',           lat: 27.37, lng: 91.63 },
  sakteng:     { name: 'Merak & Sakteng', lat: 27.36, lng: 91.98 },
  tsirang:     { name: 'Tsirang',         lat: 27.006, lng: 90.126 },
  gelephu:     { name: 'Gelephu',         lat: 26.8706, lng: 90.4847 }
};

/* Hospitality tiers from the 5-step planner (Step 3) */
const TIERS = (luxuryLabel) => [
  { id: 'farmhouse', label: 'Authentic upgraded farmhouses', note: 'Mud-and-wood homesteads with modern comforts', usdPerNight: null, inrPerNight: null },
  { id: 'boutique',  label: 'Boutique 5-star properties',    note: 'Intimate lodges and design hotels',          usdPerNight: null, inrPerNight: null },
  { id: 'luxury',    label: 'Ultra-luxury portfolio',        note: luxuryLabel,                                   usdPerNight: null, inrPerNight: null }
];

window.JOURNEYS = [
  {
    slug: 'sovereignty-of-silence',
    title: 'The Sovereignty of Silence',
    theme: ['wellness'],
    themeLabel: 'Wellness',
    duration: '6 Nights / 7 Days',
    nights: 6,
    concept: 'Ultra-luxury wellness, meditation and hot stone spa journey.',
    intro: 'A slow week of stillness: guided meditation with a senior lama, butter lamps at dusk, a riverside hot stone bath and the dawn climb to the Tiger’s Nest.',
    stay: 'Amankora (Paro / Thimphu) & Six Senses (Punakha)',
    img: 'assets/img/temple-altar.jpg',
    gallery: ['assets/img/temple-altar.jpg', 'assets/img/prayer-wheels.jpg', 'assets/img/punakha-riverside.jpg', 'assets/img/misty-dzong.jpg', 'assets/img/river-valley.jpg'],
    tiers: TIERS('Amankora & Six Senses'),
    baseUsd: null, baseInr: null,
    days: [
      ['Arrival in Paro & ascent to the capital', 'Land at Paro Airport and meet your private guide and chauffeur. A scenic riverside drive to Thimphu, an evening orientation and a traditional butter lamp lighting ceremony.', 'thimphu'],
      ['The hermitages of Thimphu', 'Morning meditation led by a senior lama at Cheri Monastery, then the majestic Buddha Dordenma overlooking the valley. Evening tasting menu of local organic ingredients.', 'thimphu'],
      ['Over the Dochula Pass to warm Punakha', 'Cross the mist-covered Dochula Pass (3,100m) and its 108 memorial chortens, then descend into the sub-tropical Punakha Valley to a cliffside lodge above the rice terraces.', 'punakha'],
      ['Palace of Great Happiness & riverside spa', 'Explore Punakha Dzong at the confluence of two rivers, cross the suspension bridge, then a private Dotsho, a hot stone bath infused with medicinal herbs.', 'punakha'],
      ['Return to Paro Valley', 'Visit Ta Dzong (National Museum) and Rinpung Dzong. An evening presentation on Gross National Happiness by a local scholar.', 'paro'],
      ['Pilgrimage to the Tiger’s Nest', 'An early private hike to Taktsang, 900 metres above the valley floor, with a premium rest break midway. Farewell dinner with live traditional music.', 'taktsang'],
      ['Final departure', 'Private transfer to Paro International Airport.', 'paro']
    ]
  },
  {
    slug: 'valleys-of-the-thunder-dragon',
    title: 'Valleys of the Thunder Dragon',
    theme: ['cultural'],
    themeLabel: 'Cultural',
    duration: '9 Nights / 10 Days',
    nights: 9,
    concept: 'Deep cultural immersion connecting western highlights with the mystical central valleys.',
    intro: 'From the capital’s living arts to the spiritual heartland of Bumthang: dzongs, ancient temples, a burning lake and a private archery tournament.',
    stay: 'Six Senses Bhutan (Thimphu, Punakha, Paro) & Pemako (Bumthang)',
    img: 'assets/img/punakha-dzong.jpg',
    gallery: ['assets/img/punakha-dzong.jpg', 'assets/img/museum-gallery.jpg', 'assets/img/palace-archery.jpg', 'assets/img/artisan-craft.jpg', 'assets/img/hero-poster.jpg'],
    tiers: TIERS('Six Senses & Pemako'),
    baseUsd: null, baseInr: null,
    days: [
      ['Touchdown in Paro', 'VIP arrival reception and chauffeur drive to Thimphu. Unwind at your luxury resort.', 'thimphu'],
      ['Living traditions of the capital', 'The National Institute for Zorig Chusum and the Textile Museum; an evening private audience at Tashichho Dzong, seat of government.', 'thimphu'],
      ['The Punakha descent', 'Traverse Dochula Pass and walk through fertile fields to Chimi Lhakhang, the Fertility Temple.', 'punakha'],
      ['High-altitude drive to the central east', 'Cross the Black Mountains via Pele La (3,420m), pass Chendebji Chorten and visit Trongsa Dzong, ancestral home of the Royal Family.', 'trongsa'],
      ['The spiritual heartland of Bumthang', 'Four valleys and some of the kingdom’s oldest temples, Kurjey Lhakhang and Jambay Lhakhang.', 'bumthang'],
      ['The Burning Lake & local life', 'Morning at Mebar Tsho, the Burning Lake; afternoon at a Swiss farm, cheese factory and Red Panda brewery.', 'tang'],
      ['Domestic flight to Paro', 'A scenic flight from Bumthang, then an afternoon at the resort spa.', 'paro'],
      ['Kyichu Lhakhang & private archery', 'A 7th-century sanctuary, then a private archery lesson with local snacks and Ara.', 'paro'],
      ['The Taktsang milestone', 'The majestic hike to the Tiger’s Nest, followed by a private massage back at the resort.', 'taktsang'],
      ['Departure', 'Morning transfer for your onward international flight.', 'paro']
    ]
  },
  {
    slug: 'kingdom-from-the-clouds',
    title: 'Kingdom from the Clouds',
    theme: ['adventure'],
    themeLabel: 'Helicopter safari',
    duration: '5 Nights / 6 Days',
    nights: 5,
    concept: 'Ultra-premium helicopter safari combining aerial photography and remote valley touchpoints.',
    intro: 'See the kingdom as the cranes do, with private helicopter hops over alpine ridges to glacial Phobjikha and the sub-tropical gorges of Punakha.',
    stay: 'Amankora Lodges (Paro, Thimphu, Punakha, Gangtey)',
    img: 'assets/img/misty-dzong.jpg',
    gallery: ['assets/img/misty-dzong.jpg', 'assets/img/snow-peak.jpg', 'assets/img/river-valley.jpg', 'assets/img/golden-terraces.jpg', 'assets/img/artisan-craft.jpg'],
    tiers: TIERS('Amankora lodges'),
    baseUsd: null, baseInr: null,
    days: [
      ['Arrival & Thimphu', 'Luxury transfer to Thimphu, the Centenary Farmers Market and the Royal Takin Preserve.', 'thimphu'],
      ['Heli-flight to Phobjikha', 'Fly over alpine ridges to the glacial Phobjikha Valley, winter home of the Black-Necked Cranes, and visit Gangtey Goemba.', 'phobjikha'],
      ['Heli-transfer to Punakha', 'Aerial views of deep gorges into Punakha, then white-water rafting on the Mo Chhu.', 'punakha'],
      ['Paro & master weavers', 'Return to Paro and meet elite weavers of intricate silk Kushutaras.', 'paro'],
      ['The sacred Taktsang trek', 'The Tiger’s Nest path with a personal guide, oxygen support and curated mountain dining.', 'taktsang'],
      ['Farewell', 'Final VIP transfer to Paro International Airport.', 'paro']
    ]
  },
  {
    slug: 'horizons-of-the-high-himalaya',
    title: 'Horizons of the High Himalaya',
    theme: ['adventure'],
    themeLabel: 'Luxury trekking',
    duration: '7 Nights / 8 Days',
    nights: 7,
    concept: 'Active high-altitude hiking with premium wilderness camps.',
    intro: 'Blue pine forests, ridge-top lakes and views of Jomolhari, trekked by day, with heated tents and a private camp chef by night.',
    stay: 'Le Méridien Thimphu, Wayabout Glamping Camps & Six Senses Paro',
    img: 'assets/img/snow-peak.jpg',
    gallery: ['assets/img/snow-peak.jpg', 'assets/img/river-valley.jpg', 'assets/img/golden-terraces.jpg', 'assets/img/hero-poster.jpg', 'assets/img/prayer-wheels.jpg'],
    tiers: TIERS('Six Senses Paro'),
    baseUsd: null, baseInr: null,
    days: [
      ['Arrival in the capital', 'Acclimatisation in Thimphu, gear check with your lead guide and a light town walk.', 'thimphu'],
      ['Thimphu to Phajoding', 'Ascend through blue pine forest to Phajoding Monastery and a heated-tent Wayabout camp with a private chef.', 'phajoding'],
      ['Ridge of lakes', 'Alpine ridges, high-altitude lakes and, on clear days, Mt. Jomolhari. Camp at Simkota Lhakhang.', 'simkota'],
      ['Descent into Paro', 'Through rhododendron forest into the valley for a recovery night at a luxury resort.', 'paro'],
      ['Cultural reset', 'Paro’s historic fortresses and authentic handicrafts.', 'paro'],
      ['The ultimate pilgrimage', 'Hike to the Tiger’s Nest, then a celebratory multi-course dinner.', 'taktsang'],
      ['Rejuvenation day', 'Spa treatments and yoga overlooking the valley.', 'paro'],
      ['Departure', 'Final transfer to Paro Airport.', 'paro']
    ]
  },
  {
    slug: 'sacred-dance-of-time',
    title: 'The Sacred Dance of Time',
    theme: ['festival', 'cultural'],
    themeLabel: 'Festival special',
    duration: '7 Nights / 8 Days',
    nights: 7,
    concept: 'Timed around the Tshechu festivals, with VIP access to the masked dances.',
    intro: 'Reserved seats for the Cham masked dances, a closed-door blessing in a 17th-century monastery and the master weavers of the royal court.',
    stay: 'Amankora (Paro / Thimphu) & Six Senses (Punakha)',
    img: 'assets/img/tshechu-mask.jpg',
    gallery: ['assets/img/tshechu-mask.jpg', 'assets/img/dzong-dance.jpg', 'assets/img/punakha-dzong.jpg', 'assets/img/artisan-craft.jpg', 'assets/img/flower-show.jpg'],
    tiers: TIERS('Amankora & Six Senses'),
    baseUsd: null, baseInr: null,
    days: [
      ['Arrival & gathering in Thimphu', 'A briefing with a resident cultural historian on the cosmic meaning of the festival masks.', 'thimphu'],
      ['VIP festival at Tashichho Dzong', 'Reserved VIP seating at the Thimphu Tshechu for the spectacular Cham dances.', 'thimphu'],
      ['The blessings of Punakha', 'Cross Dochula, visit Chimi Lhakhang, then a festival tasting menu with fine wines.', 'punakha'],
      ['Monastic courtyards & riverside rituals', 'Punakha Dzong and a private blessing inside a remote 17th-century monastery.', 'punakha'],
      ['Returning to Paro', 'The ruins of Drukgyel Dzong and a private performance by a traditional lutenist.', 'paro'],
      ['The ultimate ascent', 'A private pilgrimage to the Tiger’s Nest with a gourmet mountain picnic.', 'taktsang'],
      ['Galleries & a textile masterclass', 'Paro’s art galleries and the master weavers who dress the royal court.', 'paro'],
      ['Final departure', 'Private transfer to Paro International Airport.', 'paro']
    ]
  },
  {
    slug: 'the-uncharted-east',
    title: 'The Uncharted East',
    theme: ['adventure', 'cultural'],
    themeLabel: 'Wilderness safari',
    duration: '11 Nights / 12 Days',
    nights: 11,
    concept: 'A deep wilderness overland safari through high-end remote glamping networks.',
    intro: 'Beyond Bhutan’s highest motorable pass to Mongar, Trashigang and the semi-nomadic Brokpa of Merak and Sakteng, then home to a hot stone bath.',
    stay: 'Six Senses Lodges, Pemako & Wayabout Mobile Glamping Camps',
    img: 'assets/img/mongar-cuisine.jpg',
    gallery: ['assets/img/mongar-cuisine.jpg', 'assets/img/sakteng-feast.jpg', 'assets/img/palace-archery.jpg', 'assets/img/artisan-craft.jpg', 'assets/img/snow-peak.jpg'],
    tiers: TIERS('Six Senses & Pemako'),
    baseUsd: null, baseInr: null,
    days: [
      ['Touchdown in Paro', 'Welcome reception and transfer to Thimphu to acclimatise.', 'thimphu'],
      ['Flight to Bumthang', 'A scenic domestic flight and the historic Jakar Dzong.', 'bumthang'],
      ['Thrumshingla Pass to Mongar', 'One of Bhutan’s highest motorable passes (3,750m) through Thrumshingla National Park.', 'mongar'],
      ['The citadel of Trashigang', 'A Wayabout camp above the dramatic Dangme Chhu basin.', 'trashigang'],
      ['Merak & Sakteng', 'The semi-nomadic Brokpa people and their distinctive yak-hair hats.', 'sakteng'],
      ['Traditional arts of the east', 'Radhi village, the heart of raw silk (Bura) weaving.', 'radhi'],
      ['Back to the central valleys', 'A scenic return to your Bumthang lodge.', 'bumthang'],
      ['The Tang Valley', 'Ogyen Choling Palace Museum and evening meditation at a nunnery.', 'tang'],
      ['Flight to Paro', 'A Bhutanese cooking class to learn Ema Datshi.', 'paro'],
      ['The Tiger’s Nest', 'The iconic trek with a private mountain-view lunch.', 'taktsang'],
      ['Hot stone recovery', 'Massages, hot stone baths and a grand farewell dinner.', 'paro'],
      ['Final outbound flight', 'Private transfer to Paro International Airport.', 'paro']
    ]
  },
  {
    slug: 'tsirang-pure-farmstay',
    title: 'Tsirang Pure Farmstay Immersion',
    theme: ['agricultural'],
    themeLabel: 'Agro-tourism',
    duration: '5 Days',
    nights: 4,
    concept: 'Raw culture, mud and golden harvest rituals in multi-generational homesteads. No resorts. No filters.',
    intro: 'Live, work and feast alongside local families in authentic mud-and-wood homesteads. 100% organic Bhutanese farm life.',
    stay: 'Authentic mud-and-wood village farmsteads, Tsirang',
    img: 'assets/img/sakteng-feast.jpg',
    gallery: ['assets/img/sakteng-feast.jpg', 'assets/img/golden-terraces.jpg', 'assets/img/mongar-cuisine.jpg', 'assets/img/river-valley.jpg', 'assets/img/flower-show.jpg'],
    tiers: TIERS('Upgraded farmhouse with private facilities'),
    baseUsd: null, baseInr: null,
    farmhouse: {
      style: 'Multi-generational mud-and-wood homesteads, shoe-free wooden floors and a traditional kitchen hearth at the heart of the home.',
      amenities: ['Clean private bedding', 'Hot water on request', 'Farm-to-table meals', 'Host family guide'],
      dotsho: true
    },
    packing: [
      ['Farming gear', 'Three sets of old utility clothes. They will be stained by mud, field smoke and citrus sap.'],
      ['House slippers', 'Warm socks or clean indoor slippers for shoe-free wooden farmhouse floors.'],
      ['Field footwear', 'Sturdy trail runners or rubber boots for steep, wet terraces.'],
      ['Headlamp', 'For pitch-black village paths, outhouses and midnight cardamom kilns.']
    ],
    departures: [
      { label: 'Choice A: north via Paro', legs: [
        ['Tsirang to Thimphu / Paro', 'Approx. 4–5 hours', 'Retrace the scenic highway north and stay overnight to unwind.'],
        ['Thimphu / Paro to Paro Airport', 'Approx. 1–1.5 hours', 'Transfer directly to Paro International Airport (PBH).'],
        ['Paro to your destination', 'Flight time varies', 'Board your international flight home.']
      ]},
      { label: 'Choice B: south via Gelephu & Bagdogra', legs: [
        ['Tsirang to Gelephu (GMC)', 'Approx. 2.5–3 hours', 'Drive south through the visionary Gelephu Mindfulness City to the southern border gates.'],
        ['Gelephu to Bagdogra (IXB)', 'Approx. 4.5–5 hours', 'Cross into India over the plains of West Bengal to Bagdogra International Airport.'],
        ['Bagdogra to your destination', 'Flight time varies', 'Fly home through the main southern gateway until GMC International Airport opens.']
      ]}
    ],
    days: [
      ['The hearth & the spirit', 'Drive south as high pine forest plunges into warm, terraced valleys. Butter tea (suja) with your host family, then learn to brew Ara by the kitchen hearth before a farm-to-table dinner.', 'tsirang'],
      ['The golden threshing ritual', 'Step into shimmering rice terraces to hand-reap and thresh with the community, then share a field lunch packed in hand-woven bamboo baskets (bangchung).', 'tsirang'],
      ['Festival blessings & bamboo swings', 'Receive a red tika blessing from village elders during the autumn festival, ride the giant communal bamboo swings, and feast in a courtyard glowing with clay oil lamps.', 'tsirang'],
      ['Citrus groves & midnight smoke kilns', 'Pluck sun-ripened Tsirang oranges, walk the shaded cardamom glades at dusk, and sit with farmers by a wood-fired kiln roasting black cardamom.', 'tsirang'],
      ['The organic bounty & departure', 'Pack the morning crop, browse the Damphu market for wild honey and spices, receive a khadar blessing scarf, then depart north via Paro, or south via Gelephu and Bagdogra.', 'gelephu']
    ]
  }
];
