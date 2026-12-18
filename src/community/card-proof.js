// 手元で画像に含める項目は、オンラインに公開する設定から独立させる。
const labels={name:"名前",title:"称号",rank:"ランク",counts:"種数と記録数",field:"得意分野",
  favourites:"生き物の名前",badges:"バッジ"};
export function createProof(root,btn,portrait){
  let info=null,preview="",job=0,photo=null;
  const discard=()=>{
    job++;
    if(preview)URL.revokeObjectURL(preview);
    preview="";
  };
  const close=()=>{discard();info=photo=null;};
  function paper(data){
    if(data.style!==info?.style||data.pose!==info?.pose)photo=null;
    info=data;
    const show={name:data.named,title:data.title,rank:data.rank,counts:data.count!=null&&data.records!=null,
      field:data.field,favourites:data.favourites.length,badges:data.pins.length};
    const lines=Object.keys(labels).filter(key=>show[key]).map(key=>
      `<label><input type="checkbox" data-on-paper="${key}" checked> ${labels[key]}</label>`);
    return {heading:"調査員証の保存",body:`<div class="oc-copy">
      <figure><img data-proof alt="保存する調査員証の見本" hidden><figcaption role="status">画像を用意しています</figcaption></figure>
      ${data.named?"":'<p class="oc-intro oc-c3">野帳に50種を登録すると、名前入りの調査員証になります。</p>'}
      ${lines.length?`<fieldset><legend>画像に入れるもの</legend>${lines.join("")}</fieldset>`:""}
      <p class="oc-hint">この端末に保存します。観察写真は生き物の名前で載せます。公開設定は変わりません。</p></div>`,
      foot:btn("back","戻る","back")+btn("oc:download","画像を保存","photo","ol-main")};
  }
  async function mount(){
    const img=root.querySelector("[data-proof]");
    if(!img||!info)return close();
    discard();
    const id=job,data=info;
    const button=root.querySelector('[data-ol="oc:download"]');
    const caption=img.nextElementSibling;
    button.disabled=true;
    if(button.dataset.retry){button.textContent="画像を保存";delete button.dataset.retry;}
    img.hidden=true;img.removeAttribute("src");caption.hidden=false;
    caption.textContent="画像を用意しています";
    const keys=new Set([...root.querySelectorAll("[data-on-paper]:checked")].map(n=>n.dataset.onPaper));
    try{
      const {cardImage}=await import("./card-print.js");
      if(id!==job)return;
      photo??=portrait(data.style+":"+data.pose);
      const blob=await cardImage(data,keys,photo);
      if(id!==job)return;
      preview=URL.createObjectURL(blob);
      img.src=preview;
      await img.decode();
      if(id!==job)return;
      caption.hidden=true;img.hidden=false;
      button.disabled=false;
    }catch{
      if(id!==job)return;
      caption.textContent="画像を作れませんでした。通信と端末の空き容量を確認して、もう一度お試しください。";
      discard();
      button.textContent="もう一度試す";button.dataset.retry="true";button.disabled=false;
    }
  }
  root.addEventListener("change",e=>{if(e.target.hasAttribute("data-on-paper"))mount();});
  function download(){
    if(!preview)return mount();
    const link=document.createElement("a");
    link.href=preview;
    link.download="いきもの散歩-調査員証.png";
    document.body.appendChild(link);link.click();link.remove();
  }
  return {paper,download,mount,close};
}
