# 5th CS/IT/LIS Research Colloquium: programme and abstracts

The programme, abstracts, panel and organizers of the 5th CS/IT/LIS Research Colloquium (December 5, 2026), for the audience to read on their phones.

Plain HTML, CSS and JavaScript with no build step. The page has four views (Programme, Abstracts, Panel, Organizers) and a page for each study, each with its own link:

- `#programme`, `#abstracts`, `#panel`, `#organizers`
- `#room-1`, `#room-2`: the abstracts of one breakout room
- `#<study>` for one abstract, for example `#netplay`

Abstracts can be searched (titles, researchers, keywords and the abstract text) and filtered by room. Without JavaScript everything is shown on one long page, and printing gives the programme, every abstract in full, the panel and the organizing committee.

## Run it locally

```
python -m http.server 8131
```

Then open http://localhost:8131.

## Editing

The text is transcribed from the colloquium booklet. Edit it directly in `index.html`. Photos of the researchers, the panel and the organizing committee are in `assets/people/`, named after each person.

The booklet PDF is not part of this repository (`*.pdf` is ignored).

## Credits

The date, time and venue icons are from [Font Awesome Free](https://fontawesome.com) 6.7.2 (icons: CC BY 4.0, Copyright 2024 Fonticons, Inc.).
