// 確認の窓の決まり（画面とは切り離す）。
// 同時に開くのは1つだけ。新しく開いたら前の確認は「やめる」扱い。
// 開いている間に部屋や試合の状態が変わったら（signal が止まったら）、実行せずに閉じる。
export function createConfirmGate(onClose = () => {}) {
  let current = null;
  return {
    open(signal) {
      current?.settle(false);
      let done = false, resolve;
      const answer = new Promise(r => { resolve = r; });
      const asked = {
        answer,
        settle(value) {
          if (done) return;
          done = true;
          signal?.removeEventListener("abort", stop);
          if (current === asked) current = null;
          onClose(asked);
          resolve(value === true);
        },
      };
      const stop = () => asked.settle(false);
      current = asked;
      if (signal?.aborted) stop();
      else signal?.addEventListener("abort", stop, { once: true });
      return asked;
    },
  };
}

// showModal で開いた窓があると、それ以外の画面は押せなくなる。確認の窓は最前面の窓の中に置く
export function confirmHost(dialogs, body) {
  const open = [...dialogs].filter((d) => d.matches(":modal"));
  return open.length ? open[open.length - 1] : body;
}
