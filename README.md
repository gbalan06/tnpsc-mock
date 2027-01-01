# TNPSC Mock

Free TNPSC Group 4 mock tests built from previous question papers, by [Happie Max](https://happiemax.com).
Live at https://tnpscmock.happiemax.com

It is a static site with no build step, no server and no tracking. The visitor's name, answers and scores stay in their browser.

## Papers

| Year | Exam date | Booklet | Questions |
| --- | --- | --- | --- |
| 2025 | 12 July 2025 | CCSEIVGT/2025 | 200 |
| 2024 | 9 June 2024 | CCSE4GT/2024 | 200 |
| 2022 | 24 July 2022 | CCS4T/2022 | 200 |

Questions were transcribed from the specimen booklets published by TNPSC. Answers follow TNPSC's final answer keys, not the tentative ticks in the booklets. Printing mistakes in the originals are kept.

## Run locally

    python -m http.server 8000

Then open http://localhost:8000. Opening `index.html` directly from disk does not work, because the tests load JSON.

## Files

- `index.html`, `assets/home.js`: landing page
- `exam.html`, `assets/exam.js`: test, timer, OMR sheet, scoring and review
- `assets/effects.js`: crackers and lamp effects on the result card. The score limits for each effect are in `result()` in `assets/exam.js` (`tier`)
- `assets/common.js`: list of papers and parts
- `data/<year>.json`: questions and answers
- `tools/check_data.py`: run this after editing a data file

## After changing a script or stylesheet

Raise the number in `?v=2` on every asset link in `index.html` and `exam.html`, and keep it the same everywhere. Otherwise returning visitors can get a new page with an old stylesheet from their browser cache.

## Question format

| Field | Meaning |
| --- | --- |
| `n`, `t` | Question number and subject |
| `q`, `o` | Question and options A to D (Tamil for 1 to 100, English for 101 to 200) |
| `qt`, `ot` | Tamil version for 101 to 200. `ot` is left out when it is the same as `o` |
| `h` | Column header for matching questions |
| `fig`, `figalt` | Figure file in `assets/figs` and its description |
| `a` | Final key: `B`, `B/C` (either is accepted) or `ALL` (everyone gets the mark) |

Lines that start with `|` are table rows. Allowed markup: `<u> <b> <sup> <sub> \frac{a}{b} \sqrt{x}`.

The subject label in `t` is our own grouping, used for practice and the score breakdown. It is not from TNPSC.

## Add a paper

1. Add `data/<year>.json` in the same format and run `python tools/check_data.py`.
2. Add the year to `PAPERS` in `assets/common.js`.

## After the January 2027 exam

The exam date banner hides itself after 10 January 2027. For the next exam, change `EXAM` in `assets/home.js` and the date text in `index.html`.

## Source

Questions and answer keys are the work of the Tamil Nadu Public Service Commission. This project is not connected with TNPSC. The Anek Tamil font is under the SIL Open Font License (`assets/fonts/OFL.txt`).
