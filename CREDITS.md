# Credits

## Place data

`public/places.json`, the offline city list behind the place-search dropdown, is built from
[GeoNames](https://www.geonames.org/) data (`cities5000`, `cities15000`, `admin1CodesASCII`,
`countryInfo`), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
Changes: filtered to Indian towns of 5,000 people and over plus the largest places worldwide,
de-duplicated, coordinates rounded to three decimals and population to thousands.
Rebuild with `scripts/build-places.py`.
