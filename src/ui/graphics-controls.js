// 散歩の準備と一時停止で、同じ設定欄を移して使う。
export function setupGraphicsControls({ touch, current, change }) {
  const presets = document.getElementById("pref-gfx");
  const note = document.getElementById("pref-gfx-note");
  const toggle = document.getElementById("gfx-toggle");
  const details = document.getElementById("gfx-details");
  const result = document.getElementById("gfx-result");
  const scaleName = document.getElementById("gfx-scale-name");
  const inputs = Object.fromEntries(["scale", "target60", "distance", "shadows", "grass", "bloom"]
    .map(key => [key, document.getElementById("gfx-" + key)]));
  inputs.bloom.closest("label").hidden = touch;

  function expand(open) {
    details.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    if (open) document.getElementById("graphics").scrollIntoView({ block: "nearest" });
  }
  toggle.onclick = () => expand(details.hidden);
  for (const button of presets.children) {
    button.onclick = () => {
      change(button.dataset.v);
      result.hidden = true;
      if (button.dataset.v === "custom") expand(true);
    };
  }

  // 詳細を一つ変えたら、ほかの値はそのままに「個別」へ移る。
  for (const [key, input] of Object.entries(inputs)) {
    input.addEventListener("input", () => {
      const value = input.type === "checkbox" ? input.checked : Number(input.value);
      change("custom", { ...current().settings, [key]: value });
      result.hidden = true;
    });
  }

  function sync() {
    const { mode, settings } = current();
    for (const button of presets.children) {
      const selected = button.dataset.v === mode;
      button.classList.toggle("on", selected);
      button.setAttribute("aria-pressed", String(selected));
    }
    const notes = {
      auto: touch ? "影を省いて軽く始めます。動きに合わせて解像度と足もとの草を調整します。" : "重いときは、解像度や影、草を自動で調整します。",
      fps: "影や草を省き、60 FPSを目標に解像度を調整します。",
      high: touch ? "影と足もとの草を描きます。" : "影や草、光のにじみを描きます。",
      mid: "影と草を残し、解像度を少し下げます。",
      low: "影と草を省き、解像度を下げます。",
      custom: "細かい設定はこの端末に保存されます。",
    };
    note.textContent = notes[mode];
    toggle.querySelector("small").textContent = `${settings.scale}% · ${settings.distance} m`;
    scaleName.textContent = mode === "custom" && !settings.target60 ? "3D解像度" : "3D解像度の上限";
    for (const [key, input] of Object.entries(inputs)) {
      if (input.type === "checkbox") input.checked = settings[key];
      else input.value = settings[key];
    }
    details.querySelector("output").value = settings.scale + "%";
  }
  sync();
  return {
    sync,
    report(ms, { width, height }) {
      result.lastElementChild.textContent = `${Math.round(1000 / ms)} FPS · ${ms.toFixed(1)} ms · ${width}×${height}`;
      result.hidden = false;
    },
  };
}
