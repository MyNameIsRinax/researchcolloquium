# 5th CS/IT/LIS Research Colloquium: programme and abstracts

The programme, abstracts and panel of the 5th CS/IT/LIS Research Colloquium (December 5, 2026), for the audience to read on their phones.

Plain HTML, CSS and JavaScript with no build step. The page has three views (Programme, Abstracts, Panel) and a page for each study, each with its own link:

- `#programme`, `#abstracts`, `#panel`
- `#room-1`, `#room-2`: the abstracts of one breakout room
- `#<study>` for one abstract, for example `#netplay`

Abstracts can be searched (titles, researchers, keywords and the abstract text) and filtered by room. Without JavaScript everything is shown on one long page, and printing gives the programme, every abstract in full, and the panel.

## Run it locally

```
python -m http.server 8131
```

Then open http://localhost:8131.

## Editing

The text is transcribed from the colloquium booklet. Edit it directly in `index.html`. Photos of the researchers and the panel are in `assets/people/`, named after each person.

The booklet PDF is not part of this repository (`*.pdf` is ignored).
