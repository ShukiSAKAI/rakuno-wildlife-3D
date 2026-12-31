import { MUSIC, validChoice } from "../audio/music-library.js";

export function setupMusicPicker(onChange) {
  const mode = document.getElementById("bgm-choice");
  const library = document.getElementById("bgm-library");
  const album = document.getElementById("bgm-album");
  const song = document.getElementById("bgm-song");
  const note = document.getElementById("bgm-playing");
  const albums = new Map();
  const versions = new Map();
  for (const track of MUSIC) {
    if (!versions.has(track.version)) {
      const group = document.createElement("optgroup");
      group.label = track.version;
      versions.set(track.version, group);
      album.append(group);
    }
    if (!albums.has(track.album)) {
      albums.set(track.album, []);
      versions.get(track.version).append(new Option(track.album, track.album));
    }
    albums.get(track.album).push(track);
  }
  function fillSongs() {
    song.replaceChildren(...albums.get(album.value).map(t => new Option(t.title, t.id)));
  }
  function select(choice) {
    const track = MUSIC.find(t => t.id === choice);
    mode.value = track ? "single" : validChoice(choice);
    library.hidden = !track;
    if (track || !song.value) {
      const selected = track ?? MUSIC.find(t => t.id === "p001");
      album.value = selected.album;
      fillSongs();
      song.value = selected.id;
    }
  }
  let saved;
  try { saved = localStorage.getItem("rakuno-bgm-choice"); } catch {}
  select(saved);
  mode.onchange = () => {
    library.hidden = mode.value !== "single";
    onChange();
  };
  album.onchange = () => { fillSongs(); onChange(); };
  song.onchange = onChange;
  return {
    select,
    get value() { return mode.value === "single" ? song.value : mode.value; },
    disable(personal) {
      for (const el of [mode, album, song]) el.disabled = personal;
      if (personal) note.textContent = "";
    },
    status(id, fallback) {
      const track = MUSIC.find(t => t.id === id);
      let text = "";
      if (!mode.disabled && mode.value !== "off" && track) {
        text = fallback ? "通信待ち・北の並木道（短縮版）"
          : mode.value === "single" && id === song.value
            ? [track.version, track.scene, track.title].filter(Boolean).join(" ・ ")
            : "再生中　" + track.title;
      }
      if (note.textContent !== text) note.textContent = text;
    },
  };
}
