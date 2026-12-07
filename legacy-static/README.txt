WAYABOUT BHUTAN — FRONT-END WEBSITE
===================================

How to open
-----------
Double-click index.html, or for the smoothest result serve the folder locally:
    python3 -m http.server 8000      then visit http://localhost:8000

Files
-----
index.html        home page (all sections)
tour.html         single journey page — opened as tour.html?j=<slug>
                  (day-by-day timeline, photo slideshow, gallery, SDF estimate)
legal.html        terms & privacy (clauses from the Master Blueprint)
css/style.css     design: colours, type, layout, responsive rules
js/site.js        shared: smooth scroll, menu, header, page transitions,
                  sideways rails, SDF formula
js/main.js        home page: hero/poem scenes, journeys rail, SDF
                  calculator and the 5-step planner
js/tour.js        renders tour.html from js/data.js
js/data.js        the 7 signature journeys + map places (edit here)
js/lenis.min.js   smooth-scroll library (MIT licence)
assets/           photos, logo, hero video, self-hosted fonts (Jost, Cormorant Garamond)
                  The web-sized photos (e.g. tshechu-mask.jpg, snow-peak.jpg)
                  were made from the original camera files, which are kept
                  alongside them but are not used by the site.

Things to connect / replace before launch
-----------------------------------------
- The trip planner and newsletter forms are front-end only. Hook them up to
  your backend or email service in js/main.js (search "Front-end only").
- Add real contact details (email, phone) in the footer and menu.
- Swap in more / higher-resolution photography as it becomes available.
- Journey prices: set baseUsd / baseInr and each tier's usdPerNight /
  inrPerNight in js/data.js. Until then the page shows "quoted on request".

Colours
-------
cream #F7F2EB · beige #EEE5D8 · sand #E2D5C3 · latte #B9A28A
mocha #8F7B6A · coffee #6E5E52 · espresso #3B2F28 · ember (logo) #E07F22
