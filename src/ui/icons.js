import { illustration } from "./field-art.js";
// ボタンなどのアイコン。
// ・操作のボタン: Streamline（https://www.streamlinehq.com/、CC BY 4.0）。Iconify（https://iconify.design/）から取り出した
// ・動物・生き物: ICOOON MONO（https://icooon-mono.com/、TopeconHeroes）。素材そのものの再配布は禁止なので、
//   このファイルには入れない。scripts/build-icooon.mjs で小さな画像にして混ぜたもの（assets/m.dat）を、表示するときだけ元に戻す
//名前 → [横, 縦, 中身, 出どころ]
// 使い方: icon("info") で <svg> の文字列を返す。HTML に data-icon="info" と書いた要素には、読み込んだときに自動で入れる。
export const ICONS = {
  binoculars:[24,24,'<g fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><circle cx="6" cy="16" r="4.8"/><circle cx="18" cy="16" r="4.8"/><path d="M1.5 14.3 5 5a2.3 2.3 0 0 1 2.2-1.5h1.6A2 2 0 0 1 10.8 5.5V16M13.2 16V5.5a2 2 0 0 1 2-2h1.6A2.3 2.3 0 0 1 19 5l3.5 9.3M10.8 8h2.4m-2.4 5h2.4m-9.5 3a2.3 2.3 0 0 1 2.1-2.3m9.9 2.3a2.3 2.3 0 0 1 2.1-2.3"/></g>',"original:binoculars"],
  outfit: [14,14,"<path fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M9 3a2 2 0 1 0-2 2v1m0 0l-6 4.6a1.32 1.32 0 0 0-.5 1.06A1.34 1.34 0 0 0 1.84 13h10.32a1.34 1.34 0 0 0 1.34-1.34a1.32 1.32 0 0 0-.5-1.06Z\"/>","streamline:travel-hotel-hanger-hanger-locker-check-coat-room-cloak"],
  compass: [14,14,"<g fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M7 13.5a6.5 6.5 0 1 0 0-13a6.5 6.5 0 0 0 0 13\"/><path d=\"m7.5 10.5l2-6l-6 2L6 8z\"/></g>","streamline:location-compass-1"],
  controls: [14,14,"<g fill=\"none\" stroke=\"currentColor\" stroke-linejoin=\"round\"><path stroke-linecap=\"round\" d=\"M4.4 5.02v2.31m1.156-1.155H3.245\"/><path d=\"m1.256 5.212l-.412 3.71a2.283 2.283 0 0 0 4.311 1.273l.36-.72h2.97l.36.72a2.283 2.283 0 0 0 4.31-1.273l-.411-3.71a3 3 0 0 0-2.982-2.669H4.238a3 3 0 0 0-2.982 2.669Z\"/><path stroke-linecap=\"round\" d=\"M10.466 5.514a.248.248 0 0 1 0-.495m0 .495a.248.248 0 1 0 0-.495M8.733 6.752a.248.248 0 0 1 .495 0m-.495 0a.248.248 0 1 0 .495 0\"/></g>","streamline:controller-1"],
  info: [14, 14, "<g fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M7 13.5a6.5 6.5 0 1 0 0-13a6.5 6.5 0 0 0 0 13M5.5 10h3\"/><path d=\"M7 10V6.5H6m1-2.25a.25.25 0 0 1 0-.5m0 .5a.25.25 0 0 0 0-.5\"/></g>", "streamline:information-circle"],
  jump: [14, 14, "<path fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M7 13.5V.5M10.5 4L7 .5L3.5 4\"/>", "streamline:arrow-up-1"],
  land: [14, 14, "<path fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"m4 6.5l3 3l3-3m-3-6v9m-3.5 4h7\"/>", "streamline:arrow-down-2"],
  view: [14, 14, "<g fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"m10.15 8.063l-.841.636l-.636-.841\"/><path d=\"M9.262 8.636a2.58 2.58 0 0 0-3.25-3.585M3.795 6.865l.84-.635l.636.84\"/><path d=\"M4.682 6.293a2.58 2.58 0 0 0 3.25 3.585\"/><path d=\"M13.5 4.5a1 1 0 0 0-1-1h-2L9 1.5H5l-1.5 2h-2a1 1 0 0 0-1 1v7a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1z\"/></g>", "streamline:video-swap-camera"],
  play: [14, 14, "<path fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M1.436 12.33a1.14 1.14 0 0 0 .63 1a1.24 1.24 0 0 0 1.22 0l8.65-5.35a1.11 1.11 0 0 0 0-2L3.286.67a1.24 1.24 0 0 0-1.22 0a1.14 1.14 0 0 0-.63 1z\"/>", "streamline:button-play"],
  walk: [24, 24, "<path fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.5\" d=\"M12.75 2.991a2.25 2.25 0 1 0 4.5 0a2.25 2.25 0 0 0-4.5 0m3.592 18.079l-3.1-6.2a3 3 0 0 1-.145-2.341l1.068-3.039a1.5 1.5 0 1 0-2.829-1l-4.5 12.75a1.5 1.5 0 0 0 2.829 1l1.617-4.582l2.376 4.754a1.5 1.5 0 1 0 2.684-1.342\"/>", "streamline-ultimate:walking-1"],
  run: [24, 24, "<g fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.5\"><path d=\"M14.25 11.25V.75l4.5 3.75l-4.5 3\"/><path d=\"M11.25 3.75h-.75a9.75 9.75 0 0 0 0 19.5h12.75m0-19.5H21\"/><path d=\"M23.25 11.25H10.5a2.25 2.25 0 0 0 0 4.5h12.75M20.786 7.5H18.75m-10.106.3a6.1 6.1 0 0 0-2.436 1.512M4.68 12.066a5.85 5.85 0 0 0 0 2.868m1.528 2.754A6.1 6.1 0 0 0 8.644 19.2m3.158.3H14.7m3.188 0h2.898\"/></g>", "streamline-ultimate:athletics-running-1"],
  whistle: [14, 14, "<g fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4.25 13.5a2.5 2.5 0 1 0 0-5a2.5 2.5 0 0 0 0 5\"/><path d=\"M6.75 11V.5a5.5 5.5 0 0 1 5.5 5.5\"/></g>", "streamline:music-note-1"],
  call: [14, 14, "<g fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"m7.182 3.747l3.857 6.681m-.202-.351l-9.51 2.209L.72 11.23l6.667-7.132\"/><path d=\"m3.396 11.805l.524.907a1.421 1.421 0 1 0 2.455-1.433l-.084-.145m1.153-9.297V.583m4.803 6.057H13.5m-12.111 0h1.253m.519-4.283l.886.887m6.793 0l.886-.887\"/></g>", "streamline:announcement-megaphone"],
  tour: [14, 14, "<path fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M1.25 2.75h1.61a.49.49 0 0 1 .48.38l.51 2l5-1a3.69 3.69 0 0 1 4.4 3.59a1 1 0 0 1-1 1h-4.4l-1 1.58a2 2 0 0 1-1.68.92h-1.1a.5.5 0 0 1-.44-.73l.88-1.74H1.75a1 1 0 0 1-1-1v-4.5a.5.5 0 0 1 .5-.5\"/>", "streamline:airplane"],
  gesture: [14, 14, "<g fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M13.044 3.938a2.86 2.86 0 0 0-.546-1.508m-9.081-.866A2.86 2.86 0 0 1 4.644.531m-1.476 11.48l-.345-.393A6 6 0 0 1 1.71 9.762l-.688-1.835A1.11 1.11 0 0 1 1.38 6.66v0a1.113 1.113 0 0 1 1.706.429l.58 1.325c.436.116 1.433.57 1.943 1.452\"/><path d=\"M3.666 8.416L5.123 2.98c.161-.6.778-.957 1.38-.796v0c.6.16.956.778.795 1.379l-.874 3.262l1.224-4.567c.16-.6.778-.957 1.379-.796v0c.6.16.957.778.796 1.378l-1.34 5.003l.757-2.828c.161-.6.778-.957 1.379-.796v0c.6.161.957.779.796 1.38l-1.709 6.376a2 2 0 0 1-.932 1.215l-.385.222\"/></g>", "streamline:waving-hand"],
  chat: [14,14,"<path fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"m4.5 12.5l-4 1l1-3v-9a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1zm0-7.5h6m-6 3h4\"/>","streamline:chat-bubble-text-square"],
  talk: [14, 14, "<g fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M7.002 7.25a.25.25 0 0 1 0-.5m0 .5a.25.25 0 0 0 0-.5m-2.75.5a.25.25 0 0 1 0-.5m0 .5a.25.25 0 0 0 0-.5m5.5.5a.25.25 0 0 1 0-.5m0 .5a.25.25 0 1 0 0-.5\"/><path d=\"M6.998.56a6.44 6.44 0 0 0-5.36 10.007L.558 13.44l3.617-.654A6.44 6.44 0 1 0 6.998.56\"/></g>", "streamline:chat-bubble-typing-oval"],
  paw: [14, 14, "<path fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M1.5 9.5c.552 0 1-.672 1-1.5s-.448-1.5-1-1.5s-1 .672-1 1.5s.448 1.5 1 1.5m3-4.5c.552 0 1-.672 1-1.5S5.052 2 4.5 2s-1 .672-1 1.5s.448 1.5 1 1.5m5 0c.552 0 1-.672 1-1.5S10.052 2 9.5 2s-1 .672-1 1.5s.448 1.5 1 1.5m3 4.5c.552 0 1-.672 1-1.5s-.448-1.5-1-1.5s-1 .672-1 1.5s.448 1.5 1 1.5M10 10c0 1.38-1.62 2-3 2s-3-.62-3-2s1-3.5 3-3.5s3 2.12 3 3.5\"/>", "streamline:pet-paw"],
  photo: [14, 14, "<g fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M1.5 13.5h11a1 1 0 0 0 1-1v-11a1 1 0 0 0-1-1h-11a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1\"/><path d=\"m1.75 13.5l7.3-6.88a.5.5 0 0 1 .64 0l3.81 2.73M4.5 6a1.5 1.5 0 1 0 0-3a1.5 1.5 0 0 0 0 3\"/></g>", "streamline:landscape-2"],
  menu: [24, 24, "<path fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.5\" d=\"M2.25.753h19.5s1.5 0 1.5 1.5v1.5s0 1.5-1.5 1.5H2.25s-1.5 0-1.5-1.5v-1.5s0-1.5 1.5-1.5m0 9h19.5s1.5 0 1.5 1.5v1.5s0 1.5-1.5 1.5H2.25s-1.5 0-1.5-1.5v-1.5s0-1.5 1.5-1.5m0 9h19.5s1.5 0 1.5 1.5v1.5s0 1.5-1.5 1.5H2.25s-1.5 0-1.5-1.5v-1.5s0-1.5 1.5-1.5\"/>", "streamline-ultimate:navigation-menu-1"],
  fullscreen: [14, 14, "<path fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M11.5.5h1a1 1 0 0 1 1 1v1m-13 0v-1a1 1 0 0 1 1-1h1m3 0h3m5 5v3m-13-3v3m11 5h1a1 1 0 0 0 1-1v-1m-13 0v1a1 1 0 0 0 1 1h1m3 0h3M9 4H5a1 1 0 0 0-1 1v4a1 1 0 0 0 1 1h4a1 1 0 0 0 1-1V5a1 1 0 0 0-1-1\"/>", "streamline:expand"],
  more: [14,14,"<g fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"12\" cy=\"7\" r=\"1.5\"/><circle cx=\"7\" cy=\"7\" r=\"1.5\"/><circle cx=\"2\" cy=\"7\" r=\"1.5\"/></g>","streamline:interface-setting-menu-horizontal-navigation-dots-three-circle-button-horizontal-menu"],
  online: [14, 14, "<path fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M5 6.5a2.5 2.5 0 1 0 0-5a2.5 2.5 0 0 0 0 5m-4.5 7h9v-.542A4.51 4.51 0 0 0 4.796 8.5A4.51 4.51 0 0 0 .5 12.958zm8.5-7a2.5 2.5 0 0 0 0-5m2.5 12h2v-.542A4.51 4.51 0 0 0 10 8.61\"/>", "streamline:user-multiple-group"],
  here: [14, 14, "<g fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M11.5 5c0 3-4.5 6.5-4.5 6.5S2.5 8 2.5 5C2.5 2.549 4.549.5 7 .5s4.5 2.049 4.5 4.5\"/><path d=\"M7 6.5a1.5 1.5 0 1 0 0-3a1.5 1.5 0 0 0 0 3m4.077 3.5H12l1.5 3.5H.5L2 10h.923\"/></g>", "streamline:location-pin-3"],
  clock: [14, 14, "<g fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M7 13.5a6.5 6.5 0 1 0 0-13a6.5 6.5 0 0 0 0 13\"/><path d=\"M7 4.5V7l2.54 2.96\"/></g>", "streamline:circle-clock"],
  me: [14, 14, "<g fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M7 8a2.5 2.5 0 1 0 0-5a2.5 2.5 0 0 0 0 5m-4.27 3.9a5 5 0 0 1 8.54 0\"/><path d=\"M7 13.5a6.5 6.5 0 1 0 0-13a6.5 6.5 0 0 0 0 13\"/></g>", "streamline:user-circle-single"],
  person: [14, 14, "<g fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M13.18 13.5a6.49 6.49 0 0 0-12.36 0z\"/><path d=\"M7 9A4.232 4.232 0 1 0 7 .536A4.232 4.232 0 0 0 7 9\"/><path d=\"M8.382 6.405s-.351.691-1.382.691s-1.382-.69-1.382-.69m5.537-2.444h-.028a4.12 4.12 0 0 1-3.09-1.392a4.12 4.12 0 0 1-3.091 1.392a4.1 4.1 0 0 1-1.973-.5a4.234 4.234 0 0 1 8.182.5\"/></g>", "streamline:user-single-neutral-male"],
  map: [14, 14, "<path fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"m4.83 12.5l-3.105.717A1 1 0 0 1 .5 12.243V2.295a1 1 0 0 1 .775-.974L4.83.5zm0 0l4.34 1v-12L4.83.5zm8.67-.795a1 1 0 0 1-.775.974L9.17 13.5v-12l3.105-.717a1 1 0 0 1 1.225.974z\"/>", "streamline:map-fold"],
  target: [14, 14, "<g fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M7 11.5a4.5 4.5 0 1 0 0-9a4.5 4.5 0 0 0 0 9\"/><path d=\"M7 7.5a.5.5 0 1 0 0-1a.5.5 0 0 0 0 1m0-5v-2m0 13v-2M11.5 7h2M.5 7h2\"/></g>", "streamline:location-target-1"],
  plus: [14, 14, "<path fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M7 .5v13M.5 6.96h13\"/>", "streamline:add-1"],
  minus: [14, 14, "<path fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M.5 7h13\"/>", "streamline:subtract-1"],
  quest: [14,14,"<g fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M11.719 12.5a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1v-11a1 1 0 0 1 1-1h5.586a1 1 0 0 1 .707.293l3.414 3.414a1 1 0 0 1 .293.707zM6.777 6.375h2.5m-2.5 3.469h2.5\"/><path d=\"m2.91 9.787l.838.838L5.145 8.67M2.91 6.256l.838.838l1.397-1.955\"/></g>","streamline:task-list"],
  check: [14, 14, "<path fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"m.5 8.55l2.73 3.51a1 1 0 0 0 1.56.03L13.5 1.55\"/>", "streamline:check"],
  search: [14, 14, "<path fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M6 11.5a5.5 5.5 0 1 0 0-11a5.5 5.5 0 0 0 0 11m7.5 2L10 10\"/>", "streamline:magnifying-glass"],
  medal: [24, 24, "<g fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><path stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M16.706 17.25a2.4 2.4 0 0 0-2.353-4.075a2.4 2.4 0 0 0-4.7 0A2.4 2.4 0 0 0 7.3 17.25a2.4 2.4 0 0 0 2.353 4.075a2.4 2.4 0 0 0 4.705 0a2.4 2.4 0 0 0 2.353-4.075z\"/><path d=\"M12 17.625a.375.375 0 0 1 0-.75m0 .75a.375.375 0 0 0 0-.75\"/><path stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"m12.84 11.4l3.782-2.7a1.5 1.5 0 0 0 .628-1.221V2.25a1.5 1.5 0 0 0-1.5-1.5h-7.5a1.5 1.5 0 0 0-1.5 1.5v5.228A1.5 1.5 0 0 0 7.378 8.7l3.785 2.7M12 .75v10.5\"/></g>", "streamline-ultimate:award-medal-4"],
  star: [14, 14, "<path fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M.827 6.533L5.011 5.01L6.533.827a.497.497 0 0 1 .934 0L8.99 5.011l4.184 1.522a.497.497 0 0 1 0 .934L8.989 8.99l-1.522 4.184a.497.497 0 0 1-.934 0L5.01 8.989L.827 7.467a.497.497 0 0 1 0-.934\"/>", "streamline:star-2"],
  pause: [14,14,"<path fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M4 .5H1.5a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1H4a1 1 0 0 0 1-1v-11a1 1 0 0 0-1-1m8.5 0H10a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h2.5a1 1 0 0 0 1-1v-11a1 1 0 0 0-1-1\"/>","streamline:button-pause-2"],
  book: [14,14,"<path fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M8 13.5H1.5a1 1 0 0 1-1-1v-11a1 1 0 0 1 1-1H9m1.5 3l1.5-3l1.5 3V12a1.5 1.5 0 0 1-3 0Zm0 6h3m-10-9v13M6 4h2\"/>","streamline:interface-content-book-edit-pencil-content-write-notebook-book-edit-composition-creation"],
  sun: [24, 24, "<path fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.5\" d=\"M5.25 12a6.75 6.75 0 1 0 13.5 0a6.75 6.75 0 0 0-13.5 0M12 2.25V.75m6.894 4.356l1.061-1.061M21.75 12h1.5m-4.356 6.894l1.061 1.061M12 21.75v1.5m-6.894-4.356l-1.061 1.061M2.25 12H.75m4.356-6.894L4.045 4.045\"/>", "streamline-ultimate:weather-sun"],
  cloud: [14, 14, "<path fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M11 6.5a2.5 2.5 0 0 0-1.5.5A4.5 4.5 0 1 0 5 11.5h6a2.5 2.5 0 0 0 0-5\"/>", "streamline:cloud"],
  rain: [14, 14, "<path fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"m4 11.5l.5-1m4 1l.5-1m-3.25 3l.5-1m-5 1l.5-1m8.5 1l.5-1m-.5-4.5a2.5 2.5 0 0 0 0-5a2.54 2.54 0 0 0-1.57.55A3.75 3.75 0 1 0 5 8z\"/>", "streamline:rain-cloud"],
  snow: [14, 14, "<path fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"m5 .5l2 2l2-2M.5 9l2-2l-2-2M9 13.5l-2-2l-2 2M13.5 5l-2 2l2 2m-10-5.5L5 5m0 4l-1.5 1.5m7-7L9 5m0 4l1.5 1.5M7 2.5v9M2.5 7h9\"/>", "streamline:snow-flake"],
  fog: [24, 24, "<g fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-width=\"1.5\"><path stroke-linejoin=\"round\" d=\"M3.184 13.277a4.79 4.79 0 0 1 3.569-7.453a5.29 5.29 0 0 1 10.196-1.442a2.886 2.886 0 0 1 3.003 4.01v.004a3.826 3.826 0 0 1 1.277 4.881\"/><path d=\"M1.072 16.712H3.4m2.587 0h11.315m2.91 3.233h2.716m-14.064 0h8.762M3.4 22.984h11.833\"/></g>", "streamline-ultimate:cloud-mist-2"],
  smile: [14, 14, "<g fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M7 13.5a6.5 6.5 0 1 0 0-13a6.5 6.5 0 0 0 0 13\"/><path d=\"M4.75 5a.25.25 0 0 1 0-.5m0 .5a.25.25 0 0 0 0-.5m4.5.5a.25.25 0 0 1 0-.5m0 .5a.25.25 0 0 0 0-.5M7 11a3.5 3.5 0 0 0 3.5-3.5h-7A3.5 3.5 0 0 0 7 11\"/></g>", "streamline:smiley-happy"],
  angry: [14, 14, "<g fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M7 11c.828 0 1.5-.783 1.5-1.75S7.828 7.5 7 7.5s-1.5.784-1.5 1.75S6.172 11 7 11\"/><path d=\"M7 13.5a6.5 6.5 0 1 0 0-13a6.5 6.5 0 0 0 0 13\"/><path d=\"M4.25 6a.25.25 0 0 1 0-.5m0 .5a.25.25 0 0 0 0-.5m5.5.5a.25.25 0 0 1 0-.5m0 .5a.25.25 0 0 0 0-.5M5.345 3.484c.31.254.993.417 1.655.417s1.344-.163 1.654-.417\"/></g>", "streamline:smiley-angry"],
  cry: [14, 14, "<g fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M7 13.5a6.5 6.5 0 1 0 0-13a6.5 6.5 0 0 0 0 13\"/><path d=\"M4 9.5c.448-1.428 2.15-2.3 3.85-1.904A3.07 3.07 0 0 1 10 9.5M3.797 5.377c.092-.179.38-.497.713-.69s.753-.282.954-.272m3.072-.002c.201-.01.62.08.954.273c.333.192.621.51.713.69\"/></g>", "streamline:smiley-crying-1"],
  bow: [14, 14, "<g fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M7 .5v1m3 0l.5-.5M4 1.5L3.5 1m10 12.5h-2.347a4 4 0 0 1-3.984-3.638l-.115-1.266a.94.94 0 0 1 .462-.9v0a.944.944 0 0 1 1.41.66L9.2 10\"/><path d=\"M13.5 9.997h-1.624a1 1 0 0 1-.992-.868l-.628-4.716a1.133 1.133 0 0 0-1.803-.756v0c-.285.214-.453.55-.453.906v2.934M.5 13.5h2.347a4 4 0 0 0 3.984-3.638l.115-1.266a.94.94 0 0 0-.462-.9v0a.944.944 0 0 0-1.41.66L4.8 10\"/><path d=\"M.5 9.996h1.624a1 1 0 0 0 .992-.868l.628-4.715a1.133 1.133 0 0 1 1.803-.757v0c.285.214.453.55.453.906v2.934\"/></g>", "streamline:praying-hand"],
  point: [14, 14, "<path fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M10.5 6.13a2 2 0 0 1 1.59 2.24l-.61 4.27a1 1 0 0 1-1 .86H4a1 1 0 0 1-.93-.63L2 10.21a2 2 0 0 1 1-2.53L4.35 7V2a1.5 1.5 0 0 1 3 0v3.5z\"/>", "streamline:hand-cursor"],
  sleep: [14, 14, "<path fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M2.588 4.403H5.24L2.422 8.38h2.983M7.825.94h2.483L7.67 4.664h2.793M8.402 7.712h3.612l-3.838 5.419h4.064\"/>", "streamline:sleep"],
  together: [24, 24, "<path fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-miterlimit=\"10\" stroke-width=\"1.5\" d=\"m15.731 10.567l.784-.392c.196-.098.49 0 .686.196l1.078 2.156c.294.49.784.783 1.274.783c.196 0 .49-.098.685-.196c.686-.392.98-1.273.686-1.96L19.846 9c-.391-.784-1.077-1.47-1.96-1.764c-.881-.294-1.763-.196-2.645.196L13.086 8.51L10.44 9.881c-.196.098-.392.098-.588-.098l-1.47-1.47c-.587-.588-1.47-.588-2.057 0c-.588.588-.588 1.47 0 2.058l1.47 1.47c1.077 1.077 2.645 1.273 3.919.685l1.372-.685l1.077 1.96l-2.841 1.86c-.588.393-.98.883-1.274 1.47L8.774 20.66c-.294.784 0 1.568.784 1.96c.196.098.392.098.588.098c.588 0 1.078-.294 1.372-.882l1.274-3.528a.21.21 0 0 1 .196-.196l2.351-1.567l.196.588c.49 1.371 1.764 2.253 3.234 2.253c.294 0 .588 0 .881-.098l2.254-.588c.784-.196 1.274-.98 1.078-1.763a1.46 1.46 0 0 0-1.764-1.078l-2.253.588c-.196.098-.49-.098-.588-.294l-.196-.588m-6.523-8.5a2.94 2.94 0 1 0 0-5.88a2.94 2.94 0 0 0 0 5.88M7.15 1.186a2.94 2.94 0 0 0-1.75 5.3m1.653 8.882l-.588.392c-.588.392-.98.881-1.274 1.47l-1.274 3.527c-.294.784 0 1.567.784 1.96c.196.097.392.097.588.097c.294 0 .588-.098.784-.294m-2.6-14.207c-.587-.588-1.47-.588-2.057 0c-.588.588-.588 1.47 0 2.058l1.47 1.47c.587.587 1.47.98 2.253.98\"/>", "streamline-ultimate:group-running"],
  leaf: [14, 14, "<g fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M11.51 5.391c2 2.817.47 6.043-.27 7.301a1.42 1.42 0 0 1-1 .66c-1.45.25-5.06.529-7-2.288c-1.91-2.656-1.83-7.33-1.66-9.558A1.048 1.048 0 0 1 3 .568c2.15.619 6.63 2.167 8.51 4.823\"/><path d=\"M4.77 4.463a52 52 0 0 1 6 8.719\"/></g>", "streamline:leaf"],
  tree: [14, 14, "<g fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M5.5 6.5L7 8v5.5M7 8l1.5-1.5\"/><path d=\"M7 11.5a5.5 5.5 0 1 0 0-11a5.5 5.5 0 0 0 0 11\"/></g>", "streamline:tree-2"],
  flower: [14, 14, "<g fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M7 8.75c.828 0 1.5-.667 1.5-1.49S7.828 5.77 7 5.77s-1.5.667-1.5 1.49s.672 1.49 1.5 1.49\"/><path d=\"M13.37 5.34a2.57 2.57 0 0 0-3.24-1.64a2.3 2.3 0 0 0-.65.3a2.58 2.58 0 1 0-4.96 0a2.3 2.3 0 0 0-.65-.31a2.561 2.561 0 1 0-1.59 4.87a3 3 0 0 0 .72.12a3 3 0 0 0-.5.51a2.54 2.54 0 0 0 .57 3.57a2.59 2.59 0 0 0 3.6-.56a2.5 2.5 0 0 0 .33-.64q.123.345.34.64a2.59 2.59 0 0 0 4.283-.17a2.54 2.54 0 0 0-.113-2.84a3 3 0 0 0-.5-.51a3 3 0 0 0 .71-.12a2.55 2.55 0 0 0 1.65-3.22\"/></g>", "streamline:flower"],
  telescope: [14, 14, "<path fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M4.34 4.814L.72 6.134m.88 2.412l3.619-1.319M4.12 4.211l1.318 3.62L13.5 5.575L11.741.75zm1.377 9.039l2.5-6.135l2.5 6.135M.5 5.53l1.319 3.62\"/>", "streamline:telescope"],
  chart: [14, 14, "<path fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"m1.24 6.54l11.5-5.23M10.59.5l2.15.81l-.8 2.15m1.31 10.04h-2.5v-7a.5.5 0 0 1 .5-.5h1.5a.5.5 0 0 1 .5.5zm-5 0h-2.5V8a.5.5 0 0 1 .5-.5h1.5a.5.5 0 0 1 .5.5zm-5 0H.75v-4a.5.5 0 0 1 .5-.5h1.5a.5.5 0 0 1 .5.5z\"/>", "streamline:graph-bar-increase"],
  grad: [14, 14, "<g fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"m7 1.367l6.5 2.817L7 7L.5 4.184z\"/><path d=\"m3.45 5.469l.006 3.064S4.529 9.953 7 9.953s3.55-1.42 3.55-1.42l-.001-3.064m-8.854 5.132v-5.89m.001 8.282a1.196 1.196 0 1 0 0-2.392a1.196 1.196 0 0 0 0 2.392\"/></g>", "streamline:graduation-cap"],
  suncloud: [14, 14, "<path fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M11 8.5a2.5 2.5 0 0 0-1.5.5A4.5 4.5 0 1 0 5 13.5h6a2.5 2.5 0 0 0 0-5m.25-3.5a2.25 2.25 0 1 0 0-4.5a2.25 2.25 0 0 0 0 4.5\"/>", "streamline:sun-cloud"],
  close: [14, 14, "<path fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"m13.5.5l-13 13m0-13l13 13\"/>", "streamline:delete-1"],
  back: [14, 14, "<g fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4.75.5L2.25 3l2.5 2.5\"/><path d=\"M1.75 8.25A5.25 5.25 0 1 0 7 3H2.25\"/></g>", "streamline:arrow-round-left"],
  link: [14, 14, "<path fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"m6 3l1.464-1.464a3.536 3.536 0 0 1 5 5L11 8m-3 3l-1.464 1.465a3.536 3.536 0 0 1-5-5L3 6m6-1L5 9\"/>", "streamline:link-chain"],
  web: [14, 14, "<g fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M7 13.5a6.5 6.5 0 1 0 0-13a6.5 6.5 0 0 0 0 13\"/><path d=\"M1 9.5h1.75A1.75 1.75 0 0 0 4.5 7.75v-1.5A1.75 1.75 0 0 1 6.25 4.5A1.75 1.75 0 0 0 8 2.75V.57m5.5 6.33a3.56 3.56 0 0 0-1.62-.4H9.75a1.75 1.75 0 1 0 0 3.5A1.25 1.25 0 0 1 11 11.25v.87\"/></g>", "streamline:earth-1"],
  settings: [14, 14, "<path fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"m5.23 2.25l.43-1.11A1 1 0 0 1 6.59.5h.82a1 1 0 0 1 .93.64l.43 1.11l1.46.84l1.18-.18a1 1 0 0 1 1 .49l.4.7a1 1 0 0 1-.08 1.13l-.73.93v1.68l.75.93a1 1 0 0 1 .08 1.13l-.4.7a1 1 0 0 1-1 .49l-1.18-.18l-1.46.84l-.43 1.11a1 1 0 0 1-.93.64h-.84a1 1 0 0 1-.93-.64l-.43-1.11l-1.46-.84l-1.18.18a1 1 0 0 1-1-.49l-.4-.7a1 1 0 0 1 .08-1.13L2 7.84V6.16l-.75-.93a1 1 0 0 1-.08-1.13l.4-.7a1 1 0 0 1 1-.49l1.18.18zM5 7a2 2 0 1 0 4 0a2 2 0 0 0-4 0\"/>", "streamline:cog"],
  lock: [14, 14, "<g fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M11 5.5H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1v-6a1 1 0 0 0-1-1m-.5 0V4a3.5 3.5 0 1 0-7 0v1.5\"/><path d=\"M7 10a.5.5 0 1 0 0-1a.5.5 0 0 0 0 1\"/></g>", "streamline:padlock-square-1"],
  shuffle: [14, 14, "<g fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"m11.5 2l2 2l-2 2m-3-2h5m-2 4l2 2l-2 2\"/><path d=\"M.5 4H4l4 6h5.5m-13 0H4\"/></g>", "streamline:shuffle"],
  sound: [14, 14, "<path fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M12.495 10.5a6.9 6.9 0 0 0 1-3.5a6.9 6.9 0 0 0-1-3.5m-1.995 2c.348.42.526.955.5 1.5a2.2 2.2 0 0 1-.5 1.5M3 5H1.5c-.545 0-1 .455-1 1v2c0 .545.455 1 1 1H3l3.91 2.81c.645.447 1.573-.024 1.59-.81V3A.954.954 0 0 0 7 2.19z\"/>", "streamline:volume-level-high"],
  mute: [14, 14, "<path fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"m13.5 5.5l-3 3m0-3l3 3M3 5H1.5c-.545 0-1 .455-1 1v2c0 .545.455 1 1 1H3l3.91 2.81c.645.447 1.573-.024 1.59-.81V3A.954.954 0 0 0 7 2.19z\"/>", "streamline:volume-mute"],
  dog: [14, 14, "<g fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M3.473 4.184s-1 3.1-1 5.5c0 3 2 3.5 4.5 3.5s4.5-.5 4.5-3.5c0-2.4-1-5.5-1-5.5\"/><path d=\"m5.973 9.684l1 .5l1-.5m.75-3.5v.5m-3.5-.5v.5m-2.645 1.5h-.503c-3-.5-1.03-4.807.398-6C3.595 1.245 5.68.816 7 .816s3.405.43 4.527 1.368c1.427 1.193 3.397 5.5.397 6h-.553\"/></g>", "streamline-flex:dog-1"],
  heart: [14, 14, "<path fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M7.004 12.383L1.53 7.424c-2.975-2.975 1.398-8.688 5.474-4.066c4.076-4.622 8.43 1.11 5.475 4.066z\"/>", "streamline:heart"],
  gift: [14, 14, "<path fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M12.276 12.235V6.393H1.724v5.842a1 1 0 0 0 1 1h8.552a1 1 0 0 0 1-1M7 13.234V6.391m6.138-1.599v.6a1 1 0 0 1-1 1H1.862a1 1 0 0 1-1-1v-.6a1 1 0 0 1 1-1h10.276a1 1 0 0 1 1 1M7 3.792C7 2.917 5.98.875 4.448.875c-2.491 0-1.584 2.917-.391 2.917m2.943 0C7 2.917 8.02.875 9.552.875c2.491 0 1.584 2.917.391 2.917\"/>", "streamline:gift-2"],
  rainbow: [14, 14, "<g fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M.5 10.25a6.5 6.5 0 1 1 13 0\"/><path d=\"M3 10.25a4 4 0 0 1 8 0\"/><path d=\"M5.5 10.25a1.5 1.5 0 0 1 3 0\"/></g>", "streamline:rainbow"],
  camera: [14, 14, "<g fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M13.5 5a1 1 0 0 0-1-1h-2L9 2H5L3.5 4h-2a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1z\"/><path d=\"M7 9.75a2.25 2.25 0 1 0 0-4.5a2.25 2.25 0 0 0 0 4.5\"/></g>", "streamline:camera-1"],
  bike: [14, 14, "<g fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M.5 11.25a2.25 2.25 0 1 0 4.5 0a2.25 2.25 0 0 0-4.5 0m8.5 0a2.25 2.25 0 1 0 4.5 0a2.25 2.25 0 0 0-4.5 0m-2-.75l-3-5\"/><path d=\"M4.953 7.089L2.75 11.25L7 10.5l2.85-3.326m1.4 4.076L8.977 4.628h2.64M3 5.5h2.5\"/></g>", "streamline:bicycle-bike"],
  stop: [14, 14, "<path fill=\"none\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M12.5.5h-11a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1v-11a1 1 0 0 0-1-1\"/>", "streamline:button-stop"],
};

// ICOOON MONO の絵（並び順は scripts/build-icooon.mjs の NAMES と同じ）
const MONO = ["cow", "horse", "bear", "deer", "eagle", "bug", "spider", "snake", "frog", "snail", "mushroom", "bird", "fox", "sakura", "wheat", "butterfly", "drop", "pine", "hanger"];
const MONO_CELL = 64;
// 3Dの札にも、画面のボタンと同じ読み込み済みの絵を使う。
const masks = new Map();
export const monoMask = name => masks.get(name);

export function icon(name, cls = "") {
  const c = `ic${cls ? " " + cls : ""}`;
  // 形は、あとで CSS の型（マスク）で付ける。文字の色で塗られる
  if (MONO.includes(name)) return `<i class="${c} ic-m" data-m="${name}" aria-hidden="true"></i>`;
  const i = ICONS[name];
  if (!i) return "";
  return `<svg class="${c}" viewBox="0 0 ${i[0]} ${i[1]}" aria-hidden="true">${i[2]}</svg>`;
}

// 操作が並ぶ所は同じ絵を使う。戻る、閉じる、警告、分類を表す記号は元の形を生かす。
const pictures={
  avenue:"avenue",butterfly:"Insecta",palette:"palette",forest:"forest",history:"history",
  plant:"Plantae",family:"family",bird:"Aves",pond:"pond",sign:"sign",
  book:"book",photo:"photo",camera:"camera",medal:"medal",telescope:"compare",tree:"tree",map:"map",
  talk:"talk",chat:"chat",leaf:"leaf",star:"star",gift:"gift",heart:"heart",person:"face",
  together:"friends",online:"meet",quest:"quest",chart:"chart",outfit:"shirt",info:"info",
  walk:"boot",here:"sign",clock:"history",pencil:"pencil",search:"lens",compass:"compass",
  settings:"settings",play:"play",tour:"fly",grad:"notes",bike:"wheel",target:"clue",bell:"bell",binoculars:"watch",
};
export function illustratedIcon(key) {
  return Object.hasOwn(pictures,key) ? illustration(pictures[key]) : icon(key);
}

export function fillIcons(root = document) {
  for (const el of root.querySelectorAll("[data-art]")) el.outerHTML = illustration(el.dataset.art);
  for (const el of root.querySelectorAll("[data-icon]")) {
    if (el.querySelector(":scope > .ic")) continue;
    el.insertAdjacentHTML("afterbegin", icon(el.dataset.icon));
  }
}

// assets/m.dat を元に戻し、絵ごとに型（マスク）を作る。作った画像はこのページの中だけで使える一時的なもの（blob:）で、ファイルとしては置かない
async function loadMono() {
  const res = await fetch(new URL("../../assets/m.dat", import.meta.url), { signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error(`アイコンの取得に失敗しました (${res.status})`);
  const b = new Uint8Array(await res.arrayBuffer());
  let s = 0x9e3779b9;
  for (let i = 0; i < b.length; i++) {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    b[i] ^= s & 255;
  }
  const sheet = await createImageBitmap(new Blob([b], { type: "image/png" }));
  const cv = document.createElement("canvas");
  cv.width = cv.height = MONO_CELL;
  const ctx = cv.getContext("2d", { willReadFrequently: true });
  const rules = [];
  const urls = [];
  for (let n = 0; n < MONO.length; n++) {
    ctx.clearRect(0, 0, MONO_CELL, MONO_CELL);
    ctx.drawImage(sheet, n * MONO_CELL, 0, MONO_CELL, MONO_CELL, 0, 0, MONO_CELL, MONO_CELL);
    // 白い背景に黒の絵 → 黒いところだけ残す（透明度にする）
    const img = ctx.getImageData(0, 0, MONO_CELL, MONO_CELL);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) { d[i + 3] = 255 - d[i]; d[i] = d[i + 1] = d[i + 2] = 0; }
    ctx.putImageData(img, 0, 0);
    const blob = await new Promise((ok) => cv.toBlob(ok, "image/png"));
    const url = URL.createObjectURL(blob);
    urls.push(url);
    rules.push(`.ic-m[data-m="${MONO[n]}"]{background-color:currentColor;-webkit-mask-image:url(${url});mask-image:url(${url})}`);
  }
  sheet.close?.();
  // CSS に登録する前にデコードして、表示直後にマスクが抜けるのを防ぐ。
  await Promise.all(urls.map(async (url, i) => {
    const mask = new Image();
    mask.src = url;
    await mask.decode();
    masks.set(MONO[i], mask);
  }));
  const style = document.createElement("style");
  style.textContent = rules.join("");
  document.head.append(style);
}

if (typeof document !== "undefined") fillIcons();
export const iconsReady = typeof document === "undefined" ? Promise.resolve() : loadMono().catch((error) => {
  console.warn("アイコンを読み込めませんでした", error);
  document.documentElement.classList.add("mono-icons-unavailable");
});
