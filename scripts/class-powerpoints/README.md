# Classroom PowerPoints

The viewer uses the prepared catalogue, decks, slides, pictures and media in `powerpoints/class-powerpoints/`. The local `.class-powerpoints` link points to this folder. The viewer runs without editable PowerPoint files. Pupil answers and the last slide are stored in their browser.

## Local preview

Run `node scripts/class-powerpoints/serve.mjs` and open the loopback link printed by the server.

## Rebuilding from original presentations

The converter uses LibreOffice Impress and PyMuPDF to keep the slide artwork and text at the source coordinates. The viewer applies the Hub font to the inline text. It matches repeated question and answer slides using their text, tables and media. When it can reliably identify a matching answer slide but cannot extract every answer, it offers the original answer key after the pupil submits. Those exercises use self-marking.

To rebuild, supply the original full-length `.pptx` decks in a separate source folder. Install PyMuPDF and put LibreOffice's `soffice` and FFmpeg on the command path. On macOS, compile `render-strings-midi.swift` with `swiftc` and point `POWERPOINT_MIDI_RENDERER` at the executable for the Higher strings MIDI examples and National 5 chord demonstrations. `POWERPOINT_FFMPEG` can point at an explicit FFmpeg executable. Use a separate output folder to preserve the prepared web files.

```sh
python3 scripts/class-powerpoints/convert.py --source /path/to/originals --output /path/to/rebuilt-player
```

## Sharing

PowerPoints is an unlisted page at `/powerpoints`. Keep it out of the Hub navigation and retain the page's no-index directive. Anyone with the URL can open it. The URL has no expiry date.
