// 保存するのは選んだ画質と個別設定だけ。自動調整の結果は次の起動に持ち越さない。
const presets = {
  high: { scale: 100, distance: 900, shadows: true, grass: true, bloom: true, target60: false },
  mid:  { scale: 80, distance: 900, shadows: true, grass: true, bloom: false, target60: false },
  low:  { scale: 65, distance: 900, shadows: false, grass: false, bloom: false, target60: false },
  fps:  { scale: 65, distance: 300, shadows: false, grass: false, bloom: false, target60: true },
};
const levels = ["high", "mid", "low"];
const minScale = 35;

function graphicsMode(value) {
  return typeof value === "string" && (value === "custom" || Object.hasOwn(presets, value)) ? value : "auto";
}

function customSettings(saved) {
  const result = { ...presets.low };
  if (Number.isFinite(saved?.scale)) result.scale = Math.max(minScale, Math.min(100, Math.round(saved.scale / 5) * 5));
  if ([200, 300, 500, 900].includes(saved?.distance)) result.distance = saved.distance;
  for (const key of ["shadows", "grass", "bloom", "target60"]) {
    if (typeof saved?.[key] === "boolean") result[key] = saved[key];
  }
  return result;
}

export function createGraphics(mode, saved, touch = false) {
  mode = graphicsMode(mode);
  // 表紙や導入は負荷の計測前。スマホの自動設定は軽い状態から始める。
  const mobileAuto = touch && mode === "auto";
  let level = mode === "auto" ? (mobileAuto ? "low" : "high") : mode;
  const settings = mode === "custom" ? customSettings(saved) : { ...presets[level] };
  if (mobileAuto) {
    settings.distance = 500;
    settings.scale = 80;
  }
  let scale = mobileAuto ? presets.low.scale : settings.scale, ceiling = settings.scale, previousScale = null;
  let triedGrass = false;
  let slow = 0, fast = 0;
  const fixed = mode === "custom" && !settings.target60;
  const floor = settings.target60 ? minScale : 50;

  function resetSamples() {
    slow = fast = 0;
    previousScale = null;
  }

  function sample(ms) {
    if (fixed) return false;
    // 60 Hz では約16.7 ms。読み込みなどの一時的な遅れを除き、戻すときは長めに待つ。
    slow = ms > (settings.target60 ? 17.5 : 25) ? slow + 1 : 0;
    fast = ms < (settings.target60 ? 17 : 18) ? fast + 1 : 0;
    if (slow >= 2) {
      // 引き上げてすぐに遅くなったら、その直前の値で止める。
      if (previousScale !== null) ceiling = previousScale;
      resetSamples();
      if (mobileAuto && settings.grass) {
        settings.grass = false;
        return true;
      }
      if (scale > floor) {
        const step = ms > 24 ? 15 : 5;
        scale = Math.min(ceiling, Math.max(floor, scale - step));
        return true;
      }
      if (mode === "auto" && level !== "low") {
        level = levels[levels.indexOf(level) + 1];
        Object.assign(settings, presets[level]);
        ceiling = settings.scale;
        return true;
      }
    }
    if (fast >= 2) previousScale = null;
    // 起動後、解像度の上限でも安定したときだけ草を戻す。重ければ再表示を繰り返さない。
    if (mobileAuto && !triedGrass && scale === settings.scale && fast >= 5) {
      triedGrass = true;
      settings.grass = true;
      resetSamples();
      return true;
    }
    if (fast >= (settings.target60 ? 5 : 3) && scale < ceiling) {
      fast = 0;
      previousScale = scale;
      scale = Math.min(ceiling, scale + 5);
      return true;
    }
    return false;
  }

  return {
    mode, settings, sample, resetSamples,
    get level() { return level; },
    get scale() { return scale; },
    resume() { resetSamples(); ceiling = settings.scale; },
    // 高精細な画面で表紙の読み込みが遅いときも、個別で固定した解像度は守る。
    reduceAtStartup(ratio) {
      if (fixed || ratio <= 1) return false;
      scale = Math.max(floor, Math.floor(scale / ratio));
      return true;
    },
    pixelRatio(width, height, dpr, touch) {
      const budget = touch ? 2_000_000 : 3_700_000;
      const max = Math.min(dpr, 2, Math.sqrt(budget / (width * height)));
      const ratio = max * scale / 100;
      // 従来の画質だけは等倍の画面でも 0.6 倍より粗くしない。
      return fixed || settings.target60 ? ratio : Math.min(max * settings.scale / 100, Math.max(0.6, ratio));
    },
  };
}

// 読み物の後ろの景色だけ、窓の開閉が終わったら毎秒4回までにする。
// 画面を閉じた直後と描画先の作り直しは、前の描画からの時間を問わず更新する。
export function readingFrames() {
  let since = null, last = null, previous = null, resumeAt = 0;
  return (now, reading, refresh = false) => {
    if (!reading) {
      since = last = previous = null;
      return true;
    }
    // 1枚描くだけで入力が待たされる端末では、次に窓の操作だけを処理する時間を取る。
    // 閉じた直後、描画先の変更、タブへ戻った直後は古い時刻を持ち越さない。
    const gap = now - previous;
    if (refresh || since == null || now < previous) {
      since = now;
      resumeAt = 0;
    } else if (gap >= 900) {
      resumeAt = 0;
    } else if (gap > 120) {
      // 負荷は描画直後のフレームよりも遅れて現れることがある。
      // 窓の操作に時間を譲り、遅い端末でも背景は約1.5秒ごとに更新する。
      resumeAt = Math.min(last + 1500, Math.max(resumeAt, now + gap * 2));
    }
    previous = now;
    if (now - since >= 250 && (now - last < 250 || now < resumeAt)) return false;
    last = now;
    return true;
  };
}

// 天気による霧を残す。上空や飛行中は地上を見渡せるよう、散歩用の上限を外す。
export function limitScenery(fog, distance, aerial) {
  if (!aerial && distance < fog.far) {
    fog.far = distance;
    fog.near = Math.min(fog.near, distance * 0.55);
  }
}
