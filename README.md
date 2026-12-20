# Rosso Corsa

[Play Rosso Corsa online](https://rosso-corsa.neuronsarealsocool.chatgpt.site) on a phone or desktop browser. For an offline copy, [download Rosso Corsa](https://github.com/neuronsarealsocool/rosso-corsa/releases/latest/download/Rosso-Corsa.html) and open the saved file in a WebGL 2 browser such as Chrome or Edge. Everything is embedded for offline play. The game does not need a server or an installation.

Race the red roadster against five computer drivers over two laps of a fictional 1.299 km Lake Como circuit. Click the weather label before starting to cycle through heavy rain, light rain and dry asphalt. Best laps are saved separately for each setting when the browser allows local storage.

![Racing in heavy rain on the lakeside circuit](gameplay.jpg)

## Shared leaderboard

Open the [leaderboard](https://rosso-corsa.neuronsarealsocool.chatgpt.site/?standings=heavy) to compare two-lap race times in heavy rain, light rain or dry conditions. Each board shows the fastest 20 drivers and your own rank. The board refreshes every 15 seconds while open.

Finish a race in the online game, select **Post time · Leaderboard**, enter a public nickname and submit. Sharing is optional. Only your fastest total in each weather category counts. Choose **Remove mine** on that board to withdraw it. The downloaded game links to the online standings. Offline races stay local.

The game uses a random key stored in this browser to identify your results. Nicknames can repeat. Switching devices or clearing site data gives you a new identity and removes your access to earlier entries. The server checks a single-use start ticket, elapsed time and lap bounds. Splits come from the browser, so the leaderboard is intended for friendly competition.

## Controls

| Control | Action |
|---|---|
| Enter | Start race |
| W or ↑ | Accelerate |
| S or ↓ | Brake, then reverse |
| A and D or ← and → | Steer |
| Space | Handbrake |
| C | Cycle between chase, high chase, bonnet and front three-quarter views |
| R | Return to the middle of the road |
| Esc or P | Pause or resume |
| M | Toggle sound |
| F | Toggle fullscreen |

Brake before the bend and ease off the throttle when the rear starts sliding. The brake prompt gives a suggested speed. Wet areas reduce the grip available for steering and braking. The automatic gearbox has four forward gears.

## Phone controls

Open the live game in your phone browser and rotate to landscape for a wider view. Tap **Tilt off** to enable steering with motion sensors. Allow motion access if asked. Hold your phone in your neutral driving position as the race starts. Lower the side you want to turn toward, and tap **Centre** to recalibrate. Sensor readings are processed on the device.

Hold **Gas** to accelerate or **Brake** to slow down and reverse. Enable **Auto throttle** from Controls or Pause to accelerate automatically until you brake. You can always use the Left and Right buttons without sensor access. To switch back during a race, pause and select **Use touch steering**.

## Model and limits

The car is an original 3D approximation built from one photo. Unseen surfaces and mechanical values are inferred. The 120 Hz model solves longitudinal and lateral motion and yaw in road coordinates with a 1,290 kg assumed mass, rear-wheel drive, speed-sensitive steering, axle load transfer, slip angles, combined tyre force limits, drag, rolling resistance and steering assistance. Pitch and roll are visual effects. The circuit is flat. Collision impulses, weather, rival driving and engine sound are simplified. This game is for entertainment.

## Source and checks

With Node 24, run `npm ci` and `npm run build` to rebuild the HTML. Run `npm test` for braking distances, automated two-lap drives and leaderboard checks against in-memory SQLite. With Chrome installed, `node smoke.mjs` exercises the offline build and `node check-ui.mjs` tests menu and lap transitions with an in-memory checkpoint fixture. Run `node mobile.mjs` to exercise touch controls, simulated tilt and permission fallback. Browser tests write preview images locally.

The online build uses the Sites Vinext starter with a D1 binding named `DB`. In a fresh starter, omit the sample page and layout, copy `server/drizzle` to the starter's `drizzle` folder, and run `node server/web.cjs <starter-directory>` from this repository to assemble the game, API and schema. Apply the migration to a fresh local database, then build and serve the starter. Run `node leaderboard-test.mjs http://127.0.0.1:43271/` with your local port to test two independent Chrome sessions. The test uses fixture finishes and waits about two minutes for the real server clock.

For the iPhone input regression tests, install Playwright's WebKit browser with `node node_modules/playwright-core/cli.js install webkit`, then run `node touch-test.mjs`. These checks exercise touch controls in WebKit and Chrome, including simulated pressure, interrupted releases and pausing with multiple buttons held. Confirm long-press behaviour on a physical iPhone when available.

The original reference photo stays local and is unnecessary for the build. See artwork.txt for the two built-in ImageGen prompts. Three.js and Barlow font licenses are embedded in the HTML.
