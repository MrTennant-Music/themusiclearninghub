# Classroom PowerPoints

The PowerPoint sources stay in the local `PowerPoints/` folder. The viewer loads the converted slides and media through the PowerPoints asset route. Pupil answers and the last slide are stored in their browser.

The converter uses LibreOffice Impress and PyMuPDF to keep the slide artwork and text at the source coordinates. The viewer applies the Hub font to the inline text. It matches repeated question and answer slides using their text, tables and media. When it can reliably identify a matching answer slide but cannot extract every answer, it offers the original answer key after the pupil submits. Those exercises use self-marking.

## Local preview

Install PyMuPDF and put LibreOffice's `soffice` and FFmpeg on the command path. On macOS, compile `render-strings-midi.swift` with `swiftc` and point `POWERPOINT_MIDI_RENDERER` at the executable for the Higher strings MIDI examples and National 5 chord demonstrations. `POWERPOINT_FFMPEG` can point at an explicit FFmpeg executable.

```sh
python3 scripts/class-powerpoints/convert.py
node scripts/class-powerpoints/serve.mjs
```

Open the loopback link printed by the server.

## Sharing

PowerPoints is an unlisted page at `/powerpoints`. Keep it out of the Hub navigation and retain the page's no-index directive. Anyone with the URL can open it. The URL has no expiry date.
