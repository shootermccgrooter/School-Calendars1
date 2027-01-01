# School Calendar

This is a simple website that shows January 2027 school dates for five schools:

- Overland Trail Middle School (Blue Valley USD 229, Overland Park, KS)
- Overland Trail Elementary (Blue Valley USD 229, Overland Park, KS)
- Nativity Parish School (Leawood, KS)
- Louisburg Middle School (Louisburg USD 416, Louisburg, KS)
- Broadmoor Elementary (Louisburg USD 416, Louisburg, KS)

The page is plain HTML, CSS, and JavaScript. There is no build step. You can open it with GitHub Pages, which is free for a public repository.

The live site address is:

`https://shootermccgrooter.github.io/School-Calendars1/`

## File layout

```
School-Calendars1/
  index.html          The web page itself
  styles.css          Colors, layout, and phone-friendly styling
  script.js           Loads the data and draws the calendar
  data/
    months.json       The list of months the page can show
    jan-2027.json     January 2027 events, hours, and source links
    assignments.json  Weekly schoolwork, labeled by initials only
  README.md           This guide
  .nojekyll           Tells GitHub Pages to publish the files as-is
```

`index.html` is the page people see. `styles.css` makes it look like a calendar. `script.js` reads the JSON files and fills in the days, filters, and school hours. The dates live in `data/`, so the page code can stay the same when a new month is added.

## How to add another month (for example, February)

1. Copy `data/jan-2027.json` and name the copy `data/feb-2027.json`.
2. Open the new file and change:
   - `"month"` to `"2027-02"`
   - `"label"` to `"February 2027"`
   - the `"events"` list to the February dates
3. Open `data/months.json` and add February to the list:

```json
{
  "months": [
    { "id": "2027-01", "file": "jan-2027.json", "label": "January 2027" },
    { "id": "2027-02", "file": "feb-2027.json", "label": "February 2027" }
  ]
}
```

4. Save, commit, and push. After the change is on `main`, GitHub Pages will update the site.

Each event needs a school name, a date (`YYYY-MM-DD`), a type, and a title. Useful types are:

- `no_school`
- `first_day_back`
- `early_release`
- `event`

Keep only public school information in these files. Do not add private email links, student names, or other personal details.

## How to update schoolwork

Schoolwork lives in one file: `data/assignments.json`. The page labels each item with initials only.

To refresh it for a new week:

1. Replace `data/assignments.json` with the new file.
2. Keep the same shape: a `kids` list and an `items` list.
3. Use initials only, such as `T.A.`. Do not put full names in this file or on the page.
4. Use `unknown` for an item that belongs to the whole school.
5. Leave out email subjects and other private notes.
6. Save, commit, and push. After the change is on `main`, GitHub Pages updates the site.

Useful item types are `assignment`, `test`, `quiz`, `project`, `reading`, and `other`. A dated item needs a `date` like `2027-01-15`. A routine uses `"recurring": "daily"` or `"recurring": "weekly"` and can leave `date` empty.

## How to turn on GitHub Pages

GitHub Pages publishes this site from the `main` branch. If the website link ever stops working:

1. Open the repository on GitHub.
2. Click **Settings**.
3. In the left sidebar, click **Pages**.
4. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
5. Choose branch **main** and folder **/ (root)**.
6. Click **Save**.

Wait a minute or two, then refresh the Pages settings screen. GitHub will show the website link. After that, every change merged into `main` updates the public page.

## What a pull request is

A pull request is a proposed change. The calendar work lives on a separate branch first, so `main` stays as it was until someone reviews the change and clicks **Merge**. Merging copies the new files onto `main`. GitHub Pages publishes whatever is on `main`.
