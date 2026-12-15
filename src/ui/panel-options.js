// マウス固定中の照準はブラウザ標準の選択窓より手前に出せない。
// 値とフォーカスは元の select に残し、一覧だけを照準と同じ階層に置く。
export function createPanelOptions(reticle) {
  const list = document.createElement("div");
  list.id = "panel-options";
  list.setAttribute("role", "listbox");
  let field, active, prefix = "", typedAt = 0;

  function close() {
    if (!field) return;
    field.removeEventListener("blur", close);
    field.removeAttribute("aria-expanded");
    field.removeAttribute("aria-controls");
    field.removeAttribute("aria-activedescendant");
    field = active = null;
    prefix = "";
    list.remove();
    list.replaceChildren();
  }
  function highlight(row, reveal = false) {
    if (!row || row.hasAttribute("aria-disabled") || (!reveal && active === row)) return;
    active?.classList.remove("active");
    active = row;
    row.classList.add("active");
    field.setAttribute("aria-activedescendant", row.id);
    if (reveal) {
      const y = row.offsetTop;
      if (y < list.scrollTop) list.scrollTop = y;
      else if (y + row.offsetHeight > list.scrollTop + list.clientHeight)
        list.scrollTop = y + row.offsetHeight - list.clientHeight;
    }
  }
  function open(select) {
    close();
    field = select;
    const box = field.getBoundingClientRect();
    list.setAttribute("aria-label", field.getAttribute("aria-label") || field.name || "選択肢");
    for (const option of field.options) {
      if (option.hidden || option.parentElement.hidden) continue;
      const row = document.createElement("div");
      row.id = list.id + "-" + option.index;
      row.setAttribute("role", "option");
      row.setAttribute("aria-selected", String(option.selected));
      if (option.matches(":disabled")) row.setAttribute("aria-disabled", "true");
      row.textContent = option.label;
      row.option = option;
      list.append(row);
    }
    if (!list.childElementCount) return close();
    field.addEventListener("blur", close);
    field.setAttribute("aria-expanded", "true");
    field.setAttribute("aria-controls", list.id);
    reticle.before(list);
    const gap = 6, below = innerHeight - box.bottom - gap * 2, above = box.top - gap * 2;
    list.style.minWidth = Math.min(box.width, innerWidth - gap * 2) + "px";
    list.style.maxHeight = Math.min(416, Math.max(below, above)) + "px";
    list.style.left = Math.max(gap, Math.min(box.left, innerWidth - list.offsetWidth - gap)) + "px";
    list.style.top = (below >= list.offsetHeight ? box.bottom + gap : box.top - list.offsetHeight - gap) + "px";
    list.scrollTop = 0;
    highlight(list.querySelector('[aria-selected="true"]') || list.firstElementChild, true);
  }
  function choose(row) {
    const option = row?.option;
    if (option?.matches(":disabled")) return;
    const select = field;
    close();
    if (!option || option.selected || option.closest("select") !== select || select.matches(":disabled")) return;
    select.selectedIndex = option.index;
    select.dispatchEvent(new Event("input", {bubbles:true}));
    select.dispatchEvent(new Event("change", {bubbles:true}));
  }
  function click(el) {
    if (field) {
      // 外を押したときは一覧だけ閉じる。下の決定・退出には渡さない。
      if (el !== list) choose(list.contains(el) ? el : null);
      return true;
    }
    if (!el?.matches?.("select:enabled") || el.multiple || el.size > 1) return false;
    el.focus({preventScroll:true});
    open(el);
    return true;
  }
  function hover({x,y}) {
    if (!field) return;
    const row = document.elementFromPoint(x,y);
    if (row?.parentElement === list) highlight(row);
  }
  function scroll(e, pos) {
    if (!field) return false;
    list.scrollTop += e.deltaY * (e.deltaMode === 1 ? 36 : e.deltaMode === 2 ? list.clientHeight : 1);
    hover(pos);
    return true;
  }
  function key(e) {
    const toggle = e.key === "Enter" || e.key === " " || e.key === "F4" ||
      (e.altKey && (e.key === "ArrowDown" || e.key === "ArrowUp"));
    if (!field) {
      if (!toggle || e.repeat || !click(e.target)) return;
    } else if (e.key === "Tab") {
      close();
      return;
    } else if (e.key === "Escape") close();
    else if (toggle) choose(active);
    else {
      const rows = [...list.children].filter(row => !row.hasAttribute("aria-disabled"));
      const i = rows.indexOf(active), page = Math.max(1, Math.floor(list.clientHeight / (active?.offsetHeight || 36)) - 1);
      const next = { ArrowDown:i+1, ArrowUp:i-1, Home:0, End:rows.length-1, PageDown:i+page, PageUp:i-page };
      if (Object.hasOwn(next, e.key)) highlight(rows[Math.max(0, Math.min(rows.length-1, next[e.key]))], true);
      else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        prefix = (e.timeStamp - typedAt < 750 ? prefix : "") + e.key.toLowerCase();
        typedAt = e.timeStamp;
        highlight(rows.find(row => row.textContent.toLowerCase().startsWith(prefix)), true);
      } else return;
    }
    e.preventDefault();
    e.stopImmediatePropagation();
  }
  return { click, hover, scroll, key, close };
}
