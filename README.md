# Sumit Kumar Paul - Portfolio

Plain HTML, CSS and vanilla JS. No framework, no third-party scripts, no CDN: fonts and icons are self-hosted.

## Folder layout (every file must be at exactly this path)

```
New_Portfolio/
|-- index.html            404.html
|-- style.css             script.js
|-- favicon.ico           robots.txt        sitemap.xml        _headers
|-- Sumit_Kumar_Paul_Data_Analysis.docx   <- your resume (its name is set in index.html)
|-- build.py              README.md
|-- fonts/
|   `-- inter-latin.woff2
`-- images/
    |-- myphoto.jpeg   photo1.avif   photo2.avif   photo3.png      <- yours
    `-- og-card.png   apple-touch-icon.png   favicon-16.png   favicon-32.png
```

Not sure everything is in the right place? Run `python build.py`: it checks the layout and tells you.
`python build.py --fix` moves misplaced files into the right folders for you
(e.g. a font in the project root or a favicon inside `images/`).

## Changing the resume file
The resume's file name is read from the "Download Resume" links in `index.html` (3 places). Put the new file in the
project folder and update those 3 links; `build.py` follows automatically. Visitors always download it as
`Sumit-Kumar-Paul-Resume.docx` (set by the `download` attribute), whatever the file is called.

## Edit
Change `index.html`, `style.css`, `script.js` as usual. Open `index.html` (or use Live Server) to preview.

## Deploy
```
python build.py          # creates dist/
```
Drag the **`dist/`** folder (not the project folder) onto https://app.netlify.com/drop.

`dist/` contains only the files the website needs, so editor settings, notes and scripts are never published.
If you also want smaller CSS/JS, run `pip install rcssmin rjsmin` once; it is optional and the site works the same without it.

## Check it is live
After deploying, open these (each should load, not show a 404):
`/fonts/inter-latin.woff2`, `/favicon.ico`, `/Sumit_Kumar_Paul_Data_Analysis.docx`, `/images/og-card.png`.
A page that does not exist (e.g. `/nothing`) should show the branded 404 page.

## Notes
* Icons: Font Awesome Free (icons CC BY 4.0, https://fontawesome.com/license/free). The notice is kept inside `index.html`.
* `_headers` contains a strict Content-Security-Policy that only allows the site's own files. If you ever add a
  third-party script, font or embed, add its address there or the browser will block it.
* Replace the images in `images/` with your own; a missing image shows a tidy "Preview coming soon" panel.

## VS Code: "something went wrong activating IntelliCode support for Python"
This message comes from the separate **IntelliCode** extension, not from your code or this website. It only affects
Python autocompletion inside `build.py`. To remove it: Extensions panel -> search "IntelliCode" -> **Disable** (or
Uninstall) "IntelliCode" and "IntelliCode API Usage Examples". Keep the **Python** and **Pylance** extensions; Pylance
already provides completions. If an error still shows, open View -> Output and pick "Python" or "Pylance" to read it.
`build.py` uses only Python's standard library, so it runs on any recent Python (including 3.14).
