# EZPZ Gallery — UI Guidelines (Strict Museum Minimalism)

These rules are permanent. The gallery is minimalist. Every change to the viewer or
the main page must follow them. When in doubt, remove rather than add.

## Viewer (when a piece is opened)

1. **Zero helper / instructional copy.**
   - No subtitles, scale notes, hints, badges, captions, or extra footer text.
   - Never write things like "TRUE SCALE · 24×34"", "DRAG TO INSPECT",
     "SCALE · … PRINT BESIDE 80" DOOR", "tap to…", "scan on phone…".
2. **Zero decorative bullets or indicators.**
   - No red diamonds (♦), dots, bullets, or glyphs before lot numbers, titles, or on buttons.
3. **At most ONE primary button visible at any time.**
   - ART mode: the single button is `ORDER PRINT`.
   - WALL mode: the single button is `ORDER PRINT`.
   - AR mode: the single button is `PLACE ON WALL`.
     - iPhone Safari / Brave: it is `<a rel="ar" href="/ar/<slug>.usdz#allowsContentScaling=0">` (native ARKit Quick Look).
     - Android (WebXR / Scene Viewer): it calls `model-viewer`'s `activateAR()`.
     - Desktop: it toggles a bare inline QR code on the stage (no label, no card chrome, no second button).
   - Never stack two buttons.
4. **Layout — top bar (single pinned row, hairline bottom border):**
   - `←` on the left, `‹ 02 / 25 ›` in the centre, `×` on the right. Nothing else.
5. **Layout — stage (the majority of the screen):**
   - ART: the pure artwork. WALL: the pure 3D room with the door. AR: the pure 3D framed model.
   - No captions, no subtitles, no floating buttons inside the stage.
6. **Layout — bottom dock (mobile) / right column (desktop): maximum 2 quiet elements.**
   1. One row: the title (Pirata One) on the left, and the quiet inline text switcher
      `ART   WALL   AR` on the right. Plain uppercase monospace; the active word is bold
      and underlined in carbon ink. No pill track, no rounded segmented control, no boxes.
   2. The single button (see rule 3).
   - That is it. Let the art breathe.
7. **No scrollbars.** The viewer must never scroll horizontally or vertically on phone or desktop.

## Main gallery page

- Keep: the 4-square `EZPZ` chop at the top, `WORK  PROCESS  INQUIRE`, the framed lots with
  a clean `LOT 01` + title + `VIEW`, the `Process` timelapse, and the bare footer
  (`EZPZ` chop + `INQUIRE`).
- No diamonds, bullets, or indicator glyphs in lot headers, buttons, or the footer.
- No taglines, descriptions, helper copy, or extra footer lines.

## Before shipping any UI change

- Screenshot the viewer in ART, WALL and AR on mobile (390×844) and desktop (1440×900), plus the main page.
- Check: 0 console errors, no horizontal/vertical overflow, no helper copy, no diamonds,
  and exactly one primary button in the viewer.
- Look at the screenshots yourself and remove anything that is not the art, the title,
  the switcher, the single button, or navigation.
