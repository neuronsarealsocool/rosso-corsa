# Rosso Corsa

[Download Rosso Corsa](https://github.com/neuronsarealsocool/rosso-corsa/releases/latest/download/Rosso-Corsa.html) and open the saved file in a WebGL 2 browser such as Chrome or Edge. Everything is embedded for offline play. The game does not need a server or an installation.

Race the red roadster against five computer drivers over two laps of a fictional 1.299 km Lake Como circuit. Click the weather label before starting to cycle through heavy rain, light rain and dry asphalt. Best laps are saved separately for each setting when the browser allows local storage.

![Racing in heavy rain on the lakeside circuit](gameplay.jpg)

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

Brake before the bend and ease off the throttle when the rear starts sliding. The brake prompt gives a suggested speed. Wet areas reduce the grip available for steering and braking. The automatic gearbox has four forward gears. Touch devices have on-screen pedals and steering.

## Model and limits

The car is an original 3D approximation built from one photo. Unseen surfaces and mechanical values are inferred. The 120 Hz model solves longitudinal and lateral motion and yaw in road coordinates with a 1,290 kg assumed mass, rear-wheel drive, speed-sensitive steering, axle load transfer, slip angles, combined tyre force limits, drag, rolling resistance and steering assistance. Pitch and roll are visual effects. The circuit is flat. Collision impulses, weather, rival driving and engine sound are simplified. This game is for entertainment.

## Source and checks

Run `npm ci` and `npm run build` to rebuild the HTML. Run `npm test` for braking-distance comparisons and automated two-lap drives. With Chrome installed, `node smoke.mjs` exercises the offline build and `node check-ui.mjs` tests menu and lap transitions with an in-memory checkpoint fixture. Both write preview images locally.

The original reference photo stays local and is unnecessary for the build. See artwork.txt for the two built-in ImageGen prompts. Three.js and Barlow font licenses are embedded in the HTML.
