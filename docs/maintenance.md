# Maintenance

Some parts of the app follow rules and rates that change over time. The app keeps working with outdated ones, so they
have to be checked by hand.

| What | When | Where | Last checked |
| --- | --- | --- | --- |
| [Net salary](#net-salary) | January, and when the plan for 2027 is published | `src/lib/wage-tax.ts`, `src/lib/net-salary.ts` | not recorded |
| [Preventive checks](#preventive-checks) | Twice a year | `src/lib/health-checks.ts` | 2027-01-02 |
| [Vaccinations](#vaccinations) | End of January and in summer | `src/lib/vaccines.ts` | 2027-01-02 |
| [Vaccine names](#vaccine-names) | Once a year, in autumn | `src/lib/vaccine-products.ts` | 2027-01-02 |
| [Public holidays](#public-holidays) | January | `src/lib/holidays.ts` | not recorded |

## Net salary

The steps are in the [development docs](development.md#net-salary). `SALARY_YEAR`, the limits and rates in `net-salary.ts`,
the constants in `wage-tax.ts`, its tests and the note at the bottom of the page belong together. The average additional
contribution rate of the health insurance and the limit for mini jobs also change every year.

## Preventive checks

The list contains what statutory health insurance in Germany pays for, as decided by the G-BA. Sources:
[overview of the G-BA](https://www.g-ba.de/institution/themenschwerpunkte/frueherkennung/),
[cancer](https://www.bundesgesundheitsministerium.de/krebsfrueherkennung/) and
[check-up](https://www.bundesgesundheitsministerium.de/checkup) at the Federal Ministry of Health.

Open when last checked:

- **Mammography:** The G-BA decided on 2026-10-15 to include women from 45 to 49. The sources still said 50 to 75, without
  a date for the change. Lower `from` to 45 once it applies.
- **Prostate:** The G-BA has been working on an offer with a PSA test since October 2025, which may replace the yearly
  palpation.
- **Skin:** Under review since 2026-10-15, the interval or the group may change.

Lung cancer screening is not included, because it only applies to heavy smokers from 50 to 75.

## Vaccinations

The list contains the standard vaccinations for adults recommended by the STIKO. Sources: the
[calendar of the RKI](https://www.rki.de/impfkalender) and table 2 in the yearly recommendations, published in the
Epidemiologisches Bulletin 4 in January. Changes during the year are published in other issues.

Recommendations for jobs, travels, pregnancy or illnesses are left out.

## Vaccine names

The list contains the trade names suggested when adding a vaccination, with the diseases they protect against. Source
for current ones: the [lists of the PEI](https://www.pei.de/DE/arzneimittel/impfstoffe/impfstoffe-node.html) for each
disease, some of them with several pages. Names that are no longer sold are missing there, but still appear in old
vaccination cards, so they should stay in the list. They come from the EMA, and a few from Wikipedia (Gen H-B-Vax,
Hepatyrix, Mencevax, Meningitec, Rabivac, Typherix).

Entries store the name and the diseases, not a reference to the list.

The names for pets are in `src/lib/pet-vaccines.ts`. They are a selection of common ones without recommendations and were
not checked against an official list.

## Public holidays

They are calculated. Only new holidays and one-off ones of single states have to be added.

## Changing the lists of checks and vaccinations

- Update `CHECKS_UPDATED` or `VACCINES_UPDATED` after every check, the date is shown in the app.
- Do not change or reuse an id, entries in the database refer to it.
- Adjust the tests next to the file. Reminders are recalculated when someone opens one of the pages.
