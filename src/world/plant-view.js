// 視野を囲む6面には、向き、画角、霧による奥行きも含まれる。
// 前回と全て同じなら、前回並べた草と花の描画用配列をそのまま使う。
// 実際の描画、風による揺れ、季節・動物・当たり判定の更新は毎回元のまま。
export function rememberPlants(meshes){
 const planes=new Float64Array(24);
 let ready=false,x=0,y=0,z=0;
 const rows=meshes.filter(Boolean).map(mesh=>({mesh,count:0,visible:false,matrix:null,color:null,matVersion:0,colVersion:0}));
 function reset(){ready=false}
 function enter(frustum,camera){
   if(!ready||x!==camera.x||y!==camera.y||z!==camera.z)return false;
   const view=frustum?.planes;
   if(view?.length!==6)return false;
   for(let j=0;j<6;j++){
     const i=j*4,p=view[j];
     if(planes[i]!==p.normal.x||planes[i+1]!==p.normal.y||planes[i+2]!==p.normal.z||planes[i+3]!==p.constant)return false;
   }
   for(const row of rows){
     const m=row.mesh;
     if(m.count!==row.count||m.visible!==row.visible||
        m.instanceMatrix!==row.matrix||m.instanceColor!==row.color||
        m.instanceMatrix?.version!==row.matVersion||m.instanceColor?.version!==row.colVersion)return false;
   }
   return true;
 }
 function save(frustum,camera){
   ready=false;
   const view=frustum?.planes;
   if(view?.length!==6)return;
   x=camera.x;y=camera.y;z=camera.z;
   if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(z))return;
   for(let j=0;j<6;j++){
     const i=j*4,p=view[j],n=p.normal;
     if(!Number.isFinite(n.x)||!Number.isFinite(n.y)||!Number.isFinite(n.z)||!Number.isFinite(p.constant))return;
     planes[i]=n.x;planes[i+1]=n.y;planes[i+2]=n.z;planes[i+3]=p.constant;
   }
   for(const row of rows){
     const m=row.mesh;
     row.count=m.count;row.visible=m.visible;
     row.matrix=m.instanceMatrix;row.color=m.instanceColor;
     row.matVersion=m.instanceMatrix?.version;row.colVersion=m.instanceColor?.version;
   }
   ready=true;
 }
 return {reset,enter,save};
}
