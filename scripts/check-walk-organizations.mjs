// 公開用ファイルに、確認前の下書き・掲載に使わない個人情報・差し替え後の写真を混ぜない。
import {readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
import {reviewedGroups} from "../src/exploration/organizations.js";
const read=key=>JSON.parse(readFileSync(new URL("../data/"+key+".json",import.meta.url),"utf8"));

export function validateOrganizations(input,lookup,now=Date.now()){
  if(!Array.isArray(input))return ["団体の一覧は配列にしてください。"];
  const issues=[],seen=new Set();
  const keys=(o,allowed,scope)=>{
    if(!o || typeof o!=="object" || Array.isArray(o))return;
    const valid=new Set(allowed.split(" "));
    if(Object.keys(o).some(k=>!valid.has(k)))issues.push(scope+"に掲載しない項目があります。");
  };
  for (const [i,org] of input.entries()){
    const prefix=(i+1)+"件目";
    const [entry]=reviewedGroups([org],lookup,now);
    if(!entry){
      issues.push(prefix+"の掲載確認、活動案内、日付、公式連絡先、写真を確認してください。");
      continue;
    }
    if(seen.has(org.id))issues.push(prefix+"の団体番号が重複しています。");
    seen.add(org.id);
    keys(org,"id approved status confirmed name activity visit contact photo media event feature question",prefix);
    keys(org.event,"title day",prefix+"の予定");
    keys(org.feature,"checked title items",prefix+"の特集");
    if (entry.feature)for(const item of entry.feature.items)keys(item,"id media look",prefix+"の写真");
    keys(org.question,"checked id media prompt author answer choices research",prefix+"の一問");
    if(org.feature&&!entry.feature)issues.push(prefix+"の三枚の特集を確認してください。");
    if(org.question&&!entry.question)issues.push(prefix+"の一問を確認してください。");
  }
  return issues;
}

export function checkPublished(){
  const groups=read("walk-organizations"), blocked=new Set(read("excluded-observations").ids);
  const records=new Map(read("observations").observations.filter(o=>!blocked.has(o.id)).map(o=>[o.id,o]));
  const issues=validateOrganizations(groups,id=>records.get(id));
  if(issues.length)throw new Error(issues.join("\n"));
  return groups.length;
}
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)
  console.log("掲載条件を満たした団体　"+checkPublished()+"件");
