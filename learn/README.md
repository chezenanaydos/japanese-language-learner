# The maps on the Learn page

Each map is a plain background with separate things placed on top of it.

| Folder or file | What it is |
| --- | --- |
| `japan.svg`, `islands.svg`, `okinawa.svg`, `kyushu.svg`, `fukuoka.svg`, `osaka.svg` | The backgrounds: sea, land, ground colours and streets |
| `japan-routes.svg` | The dotted travel lines on the map of Japan |
| `assets/` | One picture for each thing: `mount-fuji.svg`, `city.svg`, `pine-tree.svg` and so on |
| `places/` | One list for each map, saying where every asset goes |

## Move, resize, add or remove something

Open the map's list, for example `places/japan.js`. Every line is one thing:

```js
{ asset: 'mount-fuji', lat: 35.23, lon: 138.73, size: 0.52 },
```

- **Move:** change `lat` and `lon`. They are real coordinates, so you can copy them from Google Maps. The bottom middle of the picture stands on that spot.
- **Resize:** change `size`. 1 is the full size of the file.
- **Remove:** delete the line.
- **Add:** copy a line and use the name of any file in `assets/`, without `.svg`.

`landmarks` are the main sights. `scenery` is the small filling, such as trees and hills. Save and reload the page to see the change. Things farther south are drawn in front.

A thing that shows on more than one map has a line in each map's list.

## Change how something looks

Edit or replace its file in `assets/` and keep the name. It changes on every map.

Place names, chapter cards and Pada are not in these files. They are in `script.js`.
