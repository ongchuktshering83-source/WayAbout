/* Editable website text, photos and settings.
   Each schema describes one data file (server/data/<key>.json). The admin
   area builds its form from the schema, and the server uses it to clean
   whatever is saved, so the two can never disagree.

   Text formatting the website understands in most fields:
     *words*          italic
     [label](/page)   link (site pages start with /, other sites with https://)
     a new line       line break                                              */

const text = (label, o = {}) => ({ type: 'text', label, ...o });
const area = (label, o = {}) => ({ type: 'text', label, rows: 4, ...o });
const image = (label, o = {}) => ({ type: 'image', label, ...o });
const video = (label, o = {}) => ({ type: 'video', label, ...o });
const bool = (label, o = {}) => ({ type: 'bool', label, ...o });
const number = (label, o = {}) => ({ type: 'number', label, ...o });
const journey = (label, o = {}) => ({ type: 'journey', label, ...o });
const group = (label, fields, o = {}) => ({ type: 'group', label, fields, ...o });
const list = (label, item, o = {}) => ({ type: 'list', label, item, ...o });

const option = group('', { label: text('Option'), selected: bool('Selected at the start') }, { inline: true });

export const SCHEMAS = {
  home: {
    title: 'Home page',
    intro: 'Every text, photo and video on the home page, top to bottom. Changes show on the website as soon as you save and reload it.',
    root: group('', {
      hero: group('1. Hero (video at the top)', {
        video: video('Background video'),
        poster: image('Poster photo', { hint: 'Shown while the video loads' }),
        logo: image('Logo over the video'),
        tagline: text('Tagline under the logo'),
        words: group('Big words that slide in as you scroll', {
          a: text('Word 1'), b: text('Word 2'), c: text('Word 3'), d: text('Word 4')
        }, { columns: 4 }),
        cue: area('Scroll hint', { rows: 2, hint: 'A new line starts a new line on the page' }),
        caption: text('Caption at the bottom of the video')
      }),
      poem: group('2. Poem', {
        eyebrow: text('Small heading'),
        lines: list('Poem lines', text('Line'), { add: 'Add a line' }),
        glow: text('Words that glow', { hint: 'Separate with commas, e.g. burning, bright' }),
        cite: text('Author line'),
        ghost: text('Big faded text that slides behind'),
        legend: area('Legend paragraph')
      }),
      statement: group('3. Statement (large sliding words)', {
        word1: text('First large word'),
        small: text('Small line beside it'),
        img1: image('Narrow photo'), img1Alt: text('Narrow photo description', { hint: 'For screen readers and search engines' }),
        img2: image('Wide photo'), img2Alt: text('Wide photo description'),
        word2: text('Second large word'),
        word3: text('Final large words')
      }),
      about: group('4. About', {
        eyebrow: text('Small heading'),
        title: area('Heading', { rows: 2 }),
        lead: area('Opening paragraph', { rows: 3 }),
        paragraphs: list('More paragraphs', area('Paragraph'), { add: 'Add a paragraph' }),
        img: image('Photo'), imgAlt: text('Photo description'), caption: text('Photo caption'),
        stats: list('Numbers row', group('', {
          value: text('Number', { hint: 'Write {journeys} to show how many journeys are on the site' }),
          small: text('Small text after the number', { hint: 'e.g. h' }),
          label: text('Label')
        }, { columns: 3 }), { add: 'Add a number', itemLabel: 'Number' }),
        team: group('Our guides (team grid)', {
          show: bool('Show the team on the website'),
          eyebrow: text('Small heading'), title: text('Heading'), intro: area('Introduction', { rows: 2 }),
          members: list('People', group('', {
            name: text('Name'), role: text('Role', { hint: 'e.g. Senior cultural guide' }),
            photo: image('Portrait', { hint: 'Optional. Without one, their initials are shown.' }),
            licence: text('Guide licence number', { hint: 'Issued by the Department of Tourism' }),
            verified: bool('Licence checked by us (shows a “verified” mark)'),
            languages: text('Languages', { hint: 'e.g. English, Hindi, Dzongkha' }),
            since: text('Guiding since', { hint: 'A year, e.g. 2009' }),
            bio: area('Short introduction', { rows: 3 })
          }, { columns: 3 }), { add: 'Add a person', itemLabel: 'Person' })
        }, { note: 'Add your real, licensed guides here, then switch on “Show the team”.' })
      }),
      experiences: group('5. Experiences (sideways cards)', {
        eyebrow: text('Small heading'),
        title: text('Heading', { hint: '*word* makes a word italic' }),
        intro: area('Introduction', { rows: 2 }),
        items: list('Cards', group('', {
          title: text('Title'), text: area('Text', { rows: 3 }),
          img: image('Photo'), alt: text('Photo description'),
          label: text('Side label', { hint: 'One faded word on the card' }),
          tall: bool('Tall card')
        }), { add: 'Add a card', itemLabel: 'Card', titleKey: 'title' })
      }),
      manifesto: group('6. Manifesto', {
        eyebrow: text('Small heading'),
        text: area('Manifesto text', { rows: 6 })
      }),
      journeys: group('7. Journeys list', {
        eyebrow: text('Small heading'),
        title: text('Heading'),
        cardCta: text('Text on a card when hovered'),
        filters: group('Filter button labels', {
          all: text('All'), wellness: text('Wellness'), cultural: text('Cultural'),
          festival: text('Festivals'), adventure: text('Adventure'), agricultural: text('Agricultural')
        }, { columns: 3 })
      }, { note: 'The journeys themselves are edited under Journeys.' }),
      farmstay: group('8. Farmstay', {
        img: image('Photo'), imgAlt: text('Photo description'),
        badgeTop: text('Badge, first line', { hint: 'e.g. 5 days' }), badgePlace: text('Badge, second line'),
        eyebrow: text('Small heading'),
        title: area('Heading', { rows: 2 }),
        lead: area('Opening paragraph', { rows: 3 }),
        days: list('Days', group('', { title: text('Title'), text: area('Text', { rows: 3 }) }), { add: 'Add a day', itemLabel: 'Day', titleKey: 'title' }),
        journey: journey('Journey the buttons open'),
        exploreLabel: text('First button'), requestLabel: text('Second button')
      }),
      partners: group('9. Partners', {
        cards: list('Photo cards', group('', {
          img: image('Photo'), alt: text('Photo description'), title: text('Title'), caption: text('Caption')
        }), { add: 'Add a photo card', itemLabel: 'Card', titleKey: 'title' }),
        title: text('Large script word'),
        intro: area('Introduction', { rows: 3 }),
        more: list('Numbered points', group('', { title: text('Title'), text: area('Text', { rows: 3 }) }), { add: 'Add a point', itemLabel: 'Point', titleKey: 'title' })
      }),
      hotels: group('9b. Our hotels (B2B)', {
        show: bool('Show this section on the website'),
        eyebrow: text('Small heading'),
        title: area('Heading', { rows: 2, hint: 'Write *words* in italics to set them in the serif script' }),
        intro: area('Introduction', { rows: 3 }),
        perks: list('What partners get', group('', { title: text('Title'), text: area('Text', { rows: 2 }) }), { add: 'Add a point', itemLabel: 'Point', titleKey: 'title' }),
        ratesLabel: text('Rates button', { hint: 'Shown under every hotel' }),
        ratesLink: text('Rates button link', { hint: 'A page like /#contact, or mailto:you@example.com' }),
        websiteLabel: text('Website button', { hint: 'Shown when a hotel has a website' }),
        items: list('Hotels', group('', {
          name: text('Hotel name'),
          place: text('Where it is', { hint: 'e.g. Olakha, Thimphu' }),
          stars: number('Stars', { hint: 'Leave empty to hide' }),
          website: text('Website', { hint: 'Full address, starting with https://' }),
          text: area('Description', { rows: 4 }),
          img: image('Main photo'), alt: text('Main photo description', { hint: 'For screen readers and search engines' }),
          gallery: list('More photos', group('', { img: image('Photo'), alt: text('Photo description') }), { add: 'Add a photo', itemLabel: 'Photo', titleKey: 'alt' }),
          facts: list('Key facts', group('', { label: text('Label'), value: text('Value') }, { inline: true }), { add: 'Add a fact', itemLabel: 'Fact', titleKey: 'label' })
        }), { add: 'Add a hotel', itemLabel: 'Hotel', titleKey: 'name' })
      }, { note: 'A showcase for travel agencies and tour operators, placed right after the Partners section.' }),
      guide: group('10. Traveller’s hub', {
        word1: text('Large faded word'), word2: text('Large solid word'),
        cards: list('Tip cards', group('', {
          title: text('Title'), text: area('Text', { rows: 3 }),
          bullets: list('Bullet points', text('Bullet'), { add: 'Add a bullet' })
        }), { add: 'Add a tip card', itemLabel: 'Card', titleKey: 'title' }),
        sdfTitle: text('Fee calculator title'),
        sdfNote: area('Fee calculator note', { rows: 2 }),
        sdfFine: area('Fee calculator small print', { rows: 2 })
      }, { note: 'The fee rates the calculator uses are under Site title & settings.' }),
      plan: group('11. Trip planner', {
        bg: image('Background photo'),
        eyebrow: text('Small heading'),
        title: area('Heading', { rows: 2 }),
        intro: area('Introduction', { rows: 2 }),
        steps: group('Step titles', {
          s1: text('Step 1'), s2: text('Step 2'), s3: text('Step 3'), s4: text('Step 4'), s5: text('Step 5')
        }, { columns: 3 }),
        labels: group('Question labels', {
          date: text('Travel date'), duration: text('Duration'), group: text('Travelling as'), gateway: text('Entry gateway'),
          pace: text('Journey pace'), regions: text('Regions'), journey: text('Journey of interest'), bespoke: text('"No particular journey" option'),
          name: text('Full name'), email: text('Email'), phone: text('Phone'), phonePlaceholder: text('Phone example'),
          citizenship: text('Citizenship'), intl: text('International option'), india: text('Indian option'),
          prefilled: text('Note when arriving from a journey', { hint: '{journey} is replaced by the journey’s name' })
        }, { columns: 3 }),
        durations: list('Duration choices', option, { add: 'Add a choice' }),
        groups: list('Travelling-as choices', option, { add: 'Add a choice' }),
        gateways: list('Gateway choices', text('Gateway'), { add: 'Add a gateway', hint: 'The first one is selected at the start' }),
        tickets: text('Flight tickets tick box'),
        paces: list('Pace choices', option, { add: 'Add a choice' }),
        regions: list('Region choices', option, { add: 'Add a choice', hint: 'Visitors can tick several' }),
        tiers: list('Hospitality tiers', group('', {
          id: text('Link id', { hint: 'farmhouse, boutique or luxury: links the journey pages’ tier to this one' }),
          label: text('Label'), note: text('Note')
        }, { columns: 3 }), { add: 'Add a tier', itemLabel: 'Tier', titleKey: 'label' }),
        addons: list('Add-ons', text('Add-on'), { add: 'Add an add-on' }),
        consent: area('Privacy note', { rows: 3, hint: '[Privacy policy](/privacy) makes a link' }),
        done: group('After sending', {
          eyebrow: text('Small heading'), thanks: text('Thank-you line', { hint: '{name} is replaced by the visitor’s first name' }),
          text: area('Message', { rows: 3 }), signature: text('Signature')
        }),
        buttons: group('Buttons', { back: text('Back'), next: text('Next'), send: text('Send'), sending: text('While sending') }, { columns: 4 })
      }),
      affiliations: group('11b. Affiliations', {
        show: bool('Show this section on the website'),
        title: area('Heading', { rows: 2, hint: '*words* in italics' }),
        intro: area('Introduction', { rows: 2 }),
        items: list('Logos', group('', {
          name: text('Name', { hint: 'Shown under the logo' }),
          logo: image('Logo', { logo: true, hint: 'An SVG file is sharpest. A PNG with a see-through or white background also works' }),
          link: text('Website', { hint: 'Optional. Full address, starting with https://' })
        }), { add: 'Add a logo', itemLabel: 'Logo', titleKey: 'name' })
      }, { note: 'Placed between the trip planner and Contact.' }),
      contact: group('12. Contact', {
        show: bool('Show this section on the website', { hint: 'Also adds Contact to the menu and points the envelope icon here' }),
        eyebrow: text('Small heading'),
        title: area('Heading', { rows: 2, hint: '*words* in italics' }),
        lead: area('Introduction', { rows: 3 }),
        clock: text('Clock label', { hint: 'Shown after the live Thimphu time, e.g. in Thimphu now' }),
        form: group('Contact form', {
          name: text('Full name'), email: text('Email'), phone: text('Phone'), phonePlaceholder: text('Phone example'),
          message: text('Message'), messagePlaceholder: text('Message example'),
          send: text('Send button'), sending: text('While sending'),
          thanks: text('Thank-you line', { hint: '{name} is replaced by the visitor’s first name' }),
          thanksText: area('Thank-you message', { rows: 2 }),
          consent: area('Privacy note', { rows: 2, hint: '[Privacy policy](/privacy) makes a link' })
        }, { columns: 2, note: 'Messages arrive under Enquiries, marked as messages.' }),
        labels: group('Contact detail labels', {
          call: text('Phone'), whatsapp: text('WhatsApp'), visit: text('Address'), map: text('Map link')
        }, { columns: 2 }),
        whatsapp: text('WhatsApp number', { hint: 'International format, e.g. +975 17791313. Leave empty to hide the WhatsApp row' })
      }, { note: 'The phone numbers and address come from Company details, so they only need changing in one place.' })
    })
  },

  tour: {
    title: 'Journey page text',
    intro: 'The fixed words around every journey page: headings, labels and buttons. Each journey’s own story, days and photos are edited under Journeys.',
    root: group('', {
      hero: group('Top of the page', { back: text('Back link'), cue: text('Scroll hint') }),
      facts: group('Facts row', { duration: text('Duration'), theme: text('Theme'), stays: text('Stays'), route: text('Route') }, { columns: 4 }),
      intro: group('Introduction', { side: area('Side note', { rows: 3 }), cta: text('Button') }),
      gallery: group('Photo gallery', { title: text('Heading') }),
      itinerary: group('Day by day', {
        eyebrow: text('Small heading'), title: text('Heading'),
        openAll: text('Open all button'), closeAll: text('Close all button'),
        day: text('Word before day numbers', { hint: 'e.g. Day' }), days: text('Plural', { hint: 'e.g. Days' }),
        routeTitle: text('Route box heading'), start: text('Label for the starting point')
      }, { columns: 2 }),
      extras: group('Farmstay extras', {
        farmEyebrow: text('Farmhouse small heading'), farmTitle: text('Farmhouse heading'),
        dotshoOn: text('Hot stone bath: available'), dotshoOff: text('Hot stone bath: unavailable'),
        packingEyebrow: text('Packing list heading'),
        departEyebrow: text('Departures small heading', { hint: '{day} is replaced by the last day number' }),
        departTitle: text('Departures heading')
      }, { columns: 2 }),
      estimate: group('Estimate box', {
        eyebrow: text('Small heading'), title: text('Heading'), text: area('Introduction', { rows: 3 }),
        intl: text('International option'), india: text('Indian option'), tier: text('Tier question'),
        adults: text('Adults'), kids: text('Children 6–12'), infants: text('Children 5 and under'),
        sdfLine: text('Fee line'), journeyLine: text('Journey line'), onRequest: text('No price yet'),
        feeOnly: text('Total label without prices'), total: text('Total label'),
        fine: area('Small print', { rows: 3 }), cta: text('Button'), book: text('Second button (book directly)')
      }, { columns: 2 }),
      next: group('Next journey link', { eyebrow: text('Small heading'), explore: text('Link text') }, { columns: 2 }),
      missing: group('Journey not found page', {
        eyebrow: text('Small heading'), title: text('Heading'), text: area('Text', { rows: 2 }), button: text('Button')
      }, { columns: 2 })
    })
  },

  site: {
    title: 'Site title & settings',
    intro: 'What shows in the browser tab and on Google, the site icon, and the fee rates used by the calculators.',
    root: group('', {
      meta: group('Browser tab and search engines', {
        title: text('Home page title', { hint: 'Shown in the browser tab and as the headline on Google' }),
        description: area('Description', { rows: 3, hint: 'The short summary Google shows under the title (about 150 characters)' }),
        suffix: text('Added after other page titles', { hint: 'e.g.  | Wayabout Bhutan' }),
        icon: image('Site icon', { hint: 'A small square image (PNG) shown in the browser tab' }),
        themeColor: text('Browser colour', { hint: 'A colour code like #F6F1EA, used by phones around the page' })
      }),
      credits: group('Photo credits', {
        title: text('Heading', { hint: 'Shown above the credits in the footer, e.g. Photo credits' }),
        notice: area('General credit line', { rows: 2, hint: 'Shown in the footer whenever a credited photo is on the page' })
      }, { note: 'Each photo\u2019s own credit is set under Photos & videos.' }),
      logos: group('Logos', {
        main: image('Logo', { hint: 'Used in the admin area and as the default hero logo' })
      }),
      sdf: group('Sustainable Development Fee rates', {
        intlRate: number('International, per guest per night (USD)'),
        inRate: number('Indian nationals, per guest per night (INR)'),
        childPercent: number('Children 6–12 pay this % of the rate')
      }, { columns: 3, note: 'Used by the fee calculator on the home page and the estimate on journey pages.' }),
      exchange: group('Live exchange rate', {
        fallbackInr: number('Rupees per US dollar if the live rate cannot be fetched'),
        note: text('Note under converted prices', { hint: '{rate} is replaced by today’s rate, e.g. At today’s rate, 1 USD = ₹{rate}' })
      }, { columns: 2, note: 'Journeys with “Convert from USD at the live rate” switched on show Indian prices converted at today’s rate.' })
    })
  },

  /* text of the booking pages: checkout, payment, guest dashboard, vault, invoice */
  booking: {
    title: 'Booking pages',
    intro: 'The text of the checkout, payment, guest dashboard, document vault and invoice pages, and your bank details for transfers.',
    root: group('', {
      checkout: group('1. Checkout', {
        eyebrow: text('Small heading'), title: area('Heading', { rows: 2 }), intro: area('Introduction', { rows: 3 }),
        tripStep: text('Step 1 heading'), travellersStep: text('Step 2 heading'),
        travellersNote: area('Step 2 note', { rows: 2 }), contactStep: text('Step 3 heading'),
        agree: area('Agreement line', { rows: 2, hint: 'Links like [Terms](/terms) work here' }),
        submit: text('Button'), summary: text('Summary heading'),
        quoteNote: area('Note when prices are quoted on request', { rows: 2 })
      }, { columns: 2 }),
      payment: group('2. Payment', {
        eyebrow: text('Small heading'), title: area('Heading', { rows: 2 }), intro: area('Introduction', { rows: 3 }),
        waiting: area('While the price is being quoted', { rows: 3 }),
        transferTitle: text('Bank transfer heading'), transferText: area('Bank transfer text', { rows: 3 }),
        reportButton: text('“I have sent it” button'), reported: area('After the guest reports a transfer', { rows: 2 }),
        cardTitle: text('Card payment heading'), cardText: area('Card payment text', { rows: 2, hint: 'Shown until the Bhutan National Bank card gateway is connected' })
      }, { columns: 2 }),
      bank: group('3. Bank details for transfers', {
        accountName: text('Account name'), bank: text('Bank'), branch: text('Branch'),
        account: text('Account number'), swift: text('SWIFT code'), note: area('Note', { rows: 2 })
      }, { columns: 3, note: 'Anything left empty shows as “to be confirmed” on the payment page.' }),
      dashboard: group('4. Guest dashboard', {
        eyebrow: text('Small heading'), title: area('Heading', { rows: 2 }), intro: area('Introduction', { rows: 3 }),
        signIn: area('Sign-in text', { rows: 2 }), codeSent: area('After the code is sent', { rows: 2 }),
        empty: area('When there are no bookings', { rows: 2 })
      }, { columns: 2 }),
      vault: group('5. Document vault', {
        eyebrow: text('Small heading'), title: area('Heading', { rows: 2 }), intro: area('Introduction', { rows: 3 }),
        locked: area('Before the deposit is received', { rows: 2 }), security: area('Security note', { rows: 3 }),
        passport: text('Passport page label'), photo: text('Photo label')
      }, { columns: 2 }),
      invoice: group('6. Invoice', {
        title: text('Heading'), terms: area('Payment terms', { rows: 3 }), thanks: area('Closing line', { rows: 2 })
      }, { columns: 3 })
    })
  },

  /* emails: admin only, never served to the public site */
  emails: {
    title: 'Email templates',
    intro: 'The emails guests receive and the alerts the team receives. Placeholders in {curly brackets} are filled in for each guest. A line holding only [Button text]({link}) becomes a button.',
    root: group('', {
      team: group('Alerts to the team', {
        send: bool('Send an alert for every new enquiry, message, booking, transfer and document upload'),
        to: text('Send alerts to', { hint: 'One address, or several separated by commas. Empty uses the company email.' }),
        prefix: text('Subject starts with', { hint: 'e.g. [Website], so the alerts are easy to filter' })
      }, { columns: 3 }),
      planner: group('Template 1: trip planner received', {
        send: bool('Send this email'), subject: text('Subject'), body: area('Message', { rows: 12 })
      }, { note: 'Placeholders: {name}, {journey}' }),
      message: group('Contact form message received', {
        send: bool('Send this email'), subject: text('Subject'), body: area('Message', { rows: 8 })
      }, { note: 'Placeholders: {name}' }),
      booking: group('Booking request received', {
        send: bool('Send this email'), subject: text('Subject'), body: area('Message', { rows: 12 })
      }, { note: 'Placeholders: {name}, {ref}, {journey}, {start}, {end}, {nights}, {sdf}, {total}, {link}' }),
      quoted: group('Your quote is ready', {
        send: bool('Send this email'), subject: text('Subject'), body: area('Message', { rows: 12 })
      }, { note: 'Sent when you set the quoted total of a booking that was waiting for one. Placeholders: {name}, {ref}, {journey}, {start}, {end}, {total}, {deposit}, {link}' }),
      confirmed: group('Template 2: booking confirmed, documents needed', {
        send: bool('Send this email'), subject: text('Subject'), body: area('Message', { rows: 16 })
      }, { note: 'Sent when you record the first payment. Placeholders: {name}, {ref}, {journey}, {start}, {end}, {nights}, {sdf}, {paid}, {link}' }),
      code: group('Sign-in code for the guest dashboard', {
        subject: text('Subject'), body: area('Message', { rows: 8 })
      }, { note: 'Always sent. Placeholders: {code}, {minutes}' })
    })
  }
};

/* ---------------- cleaning saved values ---------------- */
const ASSET = { image: /^\/assets\/img\/[^/\\]+$/, video: /^\/assets\/video\/[^/\\]+$/ };
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function clean(node, v) {
  switch (node.type) {
    case 'text': {
      if (typeof v !== 'string') return '';
      const s = v.replace(/\r\n?/g, '\n').trim();
      return s.slice(0, node.max || (node.rows ? 6000 : 400));
    }
    case 'image':
    case 'video':
      return typeof v === 'string' && ASSET[node.type].test(v) ? v : '';
    case 'bool': return v === true;
    case 'number': {
      const n = Number(v);
      return Number.isFinite(n) && n >= 0 ? n : 0;
    }
    case 'journey': return typeof v === 'string' && SLUG.test(v) ? v : '';
    case 'group': {
      const src = v && typeof v === 'object' && !Array.isArray(v) ? v : {};
      return Object.fromEntries(Object.entries(node.fields).map(([k, f]) => [k, clean(f, src[k])]));
    }
    case 'list':
      return (Array.isArray(v) ? v : []).slice(0, node.max || 60).map(x => clean(node.item, x));
    default: return null;
  }
}
