# [City Glow](https://coolcode.ca/cityglow/)

By Jeffrey Dyer. Compare Canadian night maps and explore annual satellite observations around the world.

<!-- coolcode:guide -->
Slide across Langley to follow the Fraser, then switch to Halifax and blink between the two maps. For Canadian areas, open the matching mean series in Data Drawer through your selected year. Search two reporting areas below the map and move the year slider. Try comparing the mean with the median to see how strongly a few bright places influence the regional average. The annual chart covers the named administrative area, which can be much larger than the picture.
<!-- /coolcode:guide -->

## Sources and interpretation

Maps adapt 2012 and 2016 NASA Earth Observatory composites by Joshua Stevens using Suomi NPP VIIRS data from Miguel Román, NASA GSFC. NASA EOSDIS GIBS supplies the tiles. Each pair shares a local equirectangular grid about 120 by 80 km. The date in a tile URL selects an edition. Processing differs, so use these pictures for orientation. No quantitative change is inferred from their colours.

Annual 2012–24 statistics adapt [World Bank Space2Stats](https://datacatalog.worldbank.org/search/dataset/0066940/space2stats-monthly-annual-black-marble-nighttime-lights), NASA Black Marble ADM2, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). We retain five columns at seven significant digits, display quality fractions as percentages and leave missing values empty. See the linked variable guide for gap filling and quality definitions. Administrative names follow the source. Snow, cloud, lamp type, processing and gas flares affect observed light. Searches run locally. The browser requests static country files and shared CoolCode navigation and counting assets. Share links include area IDs and view settings.

## Expand or customize

This is a reviewed edition. Add a row to scripts/places.json with slug, title, centre, matching World Bank area ID and a short observation. Check the area independently. Use a centre away from the poles and antimeridian. Install Pillow and run `python scripts/maps.py /tmp/gibs-tiles` to fetch and project matching tiles. Inspect both maps and source links. To update annual data, download the [annual CSV](https://datacatalogfiles.worldbank.org/ddh-published/0066940/DR0095685/ntl_adm2_annual.csv), run `python scripts/regions.py ntl_adm2_annual.csv`, review area matches, dates and hashes in the two indexes, and update labels. Neither dataset needs a per-visitor API key.

Run `node --test tests/*.test.mjs`, `python -m unittest discover -s tests -v` and `python scripts/build.py`. Preview with `python -m http.server -d dist`. Install tests/browser-requirements.txt and Playwright Chromium, then run `python tests/browser_smoke.py`. Push to main for GitHub Actions to test and publish Pages. Repeat the browser check with CHECK_URL=https://coolcode.ca/cityglow/.
