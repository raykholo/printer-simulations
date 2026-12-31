// A finish names a palette slot. Each choice supplies its sRGB colour
// and optionally opacity. Reuse the same geometry and finish shaders.
export function paletteButtons(machine, materials, panel, redraw) {
  const buttons = new Map();
  const slots = materials.filter(m => m.userData.palette).map(m => [m, m.opacity]);
  function choose(name) {
    const values = machine.palettes[name];
    for (const [material, original] of slots) {
      const slot = material.userData.palette;
      const value = values[slot];
      if (value == null) throw new Error("Missing colour for " + slot);
      material.color.set(value.color ?? value);
      material.opacity = value.opacity ?? original;
      const transparent = material.opacity < 1;
      if (material.transparent !== transparent) {
        material.transparent = transparent;
        material.depthWrite = !transparent;
        material.needsUpdate = true;
      }
    }
    for (const [key, button] of buttons) button.setAttribute("aria-pressed", key === name);
    redraw();
  }
  for (const name of Object.keys(machine.palettes)) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "check";
    button.textContent = machine.paletteLabels?.[name] ?? name;
    button.onclick = () => choose(name);
    panel.append(button);
    buttons.set(name, button);
  }
  if (buttons.size) choose(buttons.keys().next().value);
}
