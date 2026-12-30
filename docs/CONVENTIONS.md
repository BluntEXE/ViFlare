# ViFlare conventions

How to make things that fit the phone. The how-to steps are in [CUSTOMISING.md](CUSTOMISING.md) and [APPS.md](APPS.md); colours, type and the logo are in [BRAND.md](BRAND.md).

`python3 tests/looks_test.py` checks the rules marked (checked).

## Everything

- Ids are lowercase letters, digits and `-`, and the file has the same name as the id. (checked)
- Never change or remove a shipped id: players' saved choices point at it.
- Names shown to players are 14 characters or fewer; carriers 9. (checked)
- Every file is listed in `config.lua`, and every entry has its file. (checked)
- Use art you made or have the right to use. No real brands, and nothing taken from a game.

## Themes

- Set `--hot`, `--ground`, `--card`, `--bubble` and `--line`; write colours as `#rrggbb`.
- `--hot` carries near-black text (`#1d0c05`), so keep it light enough to read. (checked)
- `--ground` carries the phone's light text in dark mode, so keep it dark. (checked)
- Give light mode its own `--ground`, `--bubble` and `--line`, or it keeps the default light colours.
- Restyle no more than colours and the dock, so apps keep working under every theme.

## Wallpapers

- Portrait, `0 0 372 826`; under 200 KB. SVG preferred, self-contained. (checked)
- Keep the top third calm: the clock and pop-ups sit there.
- Keep the bottom quarter dark enough for white icon labels.

## Cases

- The file is `themes/case-<id>.css`. No theme id starts with `case-`. (checked)
- Free by default. A locked case uses the permission `viflare.case.<id>`, and `none` is never locked.
- One line: `:root { --case: <CSS background>; }`. No `url()`. (checked)
- A case can change shape too, all optional: `--case-edge` (thickness, 8px), `--case-shadow` (glow or inner lines), `--case-keys` (how far the side buttons move out, the case thickness unless set), `--case-key` (side button colour, one solid colour, dark grey unless set), and `--case-mini-edge` (5px) and `--case-mini-shadow` for the small phone. (checked)
- About 8 pixels show around the phone, so use broad colour or a pattern repeating every 30 pixels or less.

## Icons and sounds

- App icons: one white picture, rounded 2 px lines on a 24 x 24 grid, no background.
- Add-on app icons: copy one from `icons/kit/` (one `<rect>` background, `<path>` lines with `stroke="#fff"`), so icon packs restyle it. (checked for the kit)
- Sounds: OGG, under a second, quiet at full volume.

## Apps

- The server decides. Treat everything from the phone as untrusted: check its type and length.
- Limit anything a player can repeat: one post, alert or claim per so many seconds.
- Do not `Wait` inside an `OnAppRequest` handler; send the answer later with `SendToApp`.
- Use the phone's classes and colour variables, so the app follows the theme. Design for 368 px wide.
- Show what happened after a tap, and say when a list is empty.

## Releases

- No new folder directly under `viflare/`: the updater on servers already running refuses the whole release. (checked)

## Words in the phone

- Short and plain: "No jobs right now.", "Take", "Someone else got that one".
- Say what the player can do or what happened, not how the code works.
