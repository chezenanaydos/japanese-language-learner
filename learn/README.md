# The maps on the Learn page

There is one map of Japan. The closer maps are cuts of it, drawn sharper, so a place looks the same everywhere.

| Folder or file | What it is |
| --- | --- |
| `japan.svg` | The background of the whole map of Japan |
| `chapter.svg` | The cut that every chapter uses |
| `unit.svg` | The cut for units. It covers Okinawa so far |
| `japan-routes.svg` | The dotted travel lines on the map of Japan |
| `assets/` | One picture for each thing: `mount-fuji.svg`, `city.svg`, `pine-tree.svg` and so on |
| `places.js` | One list for all maps, saying where every asset goes |

## Move, resize, add or remove something

Open `places.js`. Every line is one thing, and a change shows on every map:

```js
{ asset: 'mount-fuji', lat: 35.0797, lon: 138.7368, size: 0.52 },
```

- **Move:** change `lat` and `lon`. They are real coordinates, so you can copy them from Google Maps. The bottom middle of the picture stands on that spot.
- **Resize:** change `size`. It is the size on the map of Japan; things grow as the map gets closer. Anything under 0.2 stays hidden until you are close enough to see it.
- **Remove:** delete the line.
- **Add:** copy a line and use the name of any file in `assets/`, without `.svg`. Some of those files are not on the map yet.

Save and reload the page to see the change. Things farther south are drawn in front.

## Change how something looks

Edit or replace its file in `assets/` and keep the name. It changes on every map.

Place names, chapter cards and Pada are not in these files. They are in `script.js`.
