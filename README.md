# Arena Shooter

A simple 3D first-person shooter in the browser. Fight one AI bot in a closed arena.

## Controls

| Input | Action |
|-------|--------|
| Mouse | Look around |
| Left click | Shoot |
| W / S | Move forward / backward |
| A / D | Strafe left / right |
| ↑ / ↓ | Move forward / backward |
| ← / → | Turn left / right |
| Space | Shoot (alternate) |

## Run locally

ES modules need to be served over HTTP (not opened as `file://`).

```bash
# Python 3
python3 -m http.server 8080

# or Node.js (npx)
npx serve .
```

Then open [http://localhost:8080](http://localhost:8080).

## Tech

- [Three.js](https://threejs.org/) (loaded from CDN)
- No build step required
