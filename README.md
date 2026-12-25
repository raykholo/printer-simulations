# Printer simulations

3D printers in their own CAD, moved by their real firmware, in the browser: **https://raykholo.github.io/printer-simulations/**

![3DBenchy on a Printrbot Play](sims/printrbot-play-benchy/picture.jpg)

- The firmware is the real one, running on a simulated control board. The recording holds what the motors did, not what the G-code asked for.
- The model comes from the printer's CAD. Every part follows the joint it has there: screws and pulleys turn at their real ratio, the switch lever moves when the arm reaches it.
- The plastic is drawn from the G-code's lines. Each appears when the simulated extruder motor has pushed that line's filament.
- Fans turn when the firmware switches them on, about ten times slower than real ones so you can see it.

Turn and zoom the printer, hide the covers, follow the nozzle, press a line of G-code to jump there.

## Use it in your page

```html
<iframe src="https://raykholo.github.io/printer-simulations/view/?sim=printrbot-play-benchy&embed=1" width="100%" height="560" style="border:0" title="Printrbot Play printing a 3DBenchy"></iframe>
```

`?model=NAME` instead of `?sim=NAME` gives the machine alone, with a slider for each axis. `&t=SECONDS` and `&speed=N` set where and how fast it starts.

## Add a printer or a print

See [ADDING.md](ADDING.md).

## Licences

| What | Licence |
|---|---|
| Viewer and tools | MIT ([LICENSE](LICENSE)) |
| `models/printrbot-play` | Printrbot's CAD of the Play, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/), changed: screws, cables, belts, spring and fans added, joints made, catalogue hardware replaced by plain shapes. Same licence. |
| 3DBenchy | public domain, by Creative Tools and NTI Group |
| `view/lib` | three.js, MIT ([its licence](view/lib/LICENSE-three)) |
