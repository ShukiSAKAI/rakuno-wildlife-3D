// 学内の静止した部品だけを対象にする。距離で部品を取り替えず、視野外と片面の裏を描画から省く。
// 各部品の元の並びを保ち、影・当たり・クリックのための全ての面は保持する。
export function trimViews(T,scene,{size=48,minFaces=950,pruneBack=true,sunShadow}={}){
 const thin=new Set(['渡り廊下','本館の外壁と窓','希望の塔・上階の格子と連絡部','本館東・ガラスの渡り廊下'])
 const targets=scene.children.filter(m=>m.isMesh&&m.userData.campusScenery&&m.matrixAutoUpdate===false&&m.geometry.index&&m.geometry.index.count>=minFaces*3&&m.geometry.groups.length===0&&m.geometry.drawRange.start===0&&m.geometry.drawRange.count===Infinity&&!m.isInstancedMesh&&!m.isSkinnedMesh&&!m.material.wireframe&&!Array.isArray(m.material)&&m.matrix.determinant()>0)
 const mvp=new T.Matrix4(),frustum=new T.Frustum(),eye=new T.Vector3()
 const A=new T.Vector3(),B=A.clone(),C=A.clone(),N=A.clone()
 const stride=size*3
 for(const m of targets){
  const g=m.geometry,p=g.attributes.position,ix=g.index,original=ix.array,part=new original.constructor(original.length)
  // 片面の建物など、大きな平面がある部品だけを対象にする。樹木や像、雪は視野外だけを省く。
  const reverse=pruneBack&&!thin.has(m.name)&&m.material.side===T.FrontSide&&!m.material.transparent&&g.attributes.roomLight?.array.some(v=>v)
  const normals=reverse?new Float32Array(original.length/3*4):null
  const boxes=[]
  const clipped=new T.BufferAttribute(part,1)
  clipped.setUsage(T.DynamicDrawUsage)
  for(let i=0;i<original.length;i+=stride){
    const box=new T.Box3()
    for(let j=i;j<Math.min(i+stride,original.length);j+=3){
      A.fromBufferAttribute(p,original[j]).applyMatrix4(m.matrix);B.fromBufferAttribute(p,original[j+1]).applyMatrix4(m.matrix);C.fromBufferAttribute(p,original[j+2]).applyMatrix4(m.matrix)
      box.expandByPoint(A).expandByPoint(B).expandByPoint(C)
      if(reverse){
        // 窓枠など画素より細い面は裏表の丸めが変わるため、描画機器に任せる。
        const longest=Math.sqrt(Math.max(A.distanceToSquared(B),B.distanceToSquared(C),C.distanceToSquared(A)))
        N.subVectors(B,A).cross(C.sub(A))
        if(N.length()<longest*.048)continue
        N.normalize()
        const k=j/3*4
        normals[k]=N.x;normals[k+1]=N.y;normals[k+2]=N.z;normals[k+3]=N.dot(A)
      }
    }
    boxes.push(box.expandByScalar(.04))
  }
  const flags=new Uint8Array(boxes.length),last=new T.Vector3(Infinity,0,0)
  const old=m.matrix.clone()
  trimSunShadow(T,m,sunShadow,boxes,stride,old)
  let used=original.length,changed=true
  // 状態はこの描画に限る。複数のカメラ・望遠・飛行・季節変更時にも同じ判定を使う。
  m.onBeforeRender=(renderer,scene,cam,geometry,mat)=>{
    if(!cam.isPerspectiveCamera||mat!==m.material||mat.wireframe||!m.matrixWorld.equals(old)||reverse&&mat.side!==T.FrontSide||m.userData.noTrim){
      g.index=ix;g.drawRange.count=Infinity
      return
    }
    eye.setFromMatrixPosition(cam.matrixWorld)
    const planes=frustum.setFromProjectionMatrix(mvp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)).planes
    let dirty=changed||reverse&&last.distanceToSquared(eye)>.25
    for(let i=0;i<boxes.length;i++){
      const box=boxes[i],min=box.min,max=box.max
      let draw=1
      for(let j=0;j<6;j++){
        const q=planes[j],n=q.normal
        if(n.x*(n.x<0?min.x:max.x)+n.y*(n.y<0?min.y:max.y)+n.z*(n.z<0?min.z:max.z)+q.constant<0){draw=0;break}
      }
      if(flags[i]!==draw){flags[i]=draw;dirty=true}
    }
    if(dirty){
      used=0;changed=false;last.copy(eye)
      for(let i=0;i<boxes.length;i++)if(flags[i]){
        const start=i*stride,end=Math.min(start+stride,original.length)
        if(reverse){
          for(let j=start,q=start/3*4;j<end;j+=3,q+=4){
            if(normals[q]*eye.x+normals[q+1]*eye.y+normals[q+2]*eye.z<normals[q+3]-.53)continue
            part[used++]=original[j];part[used++]=original[j+1];part[used++]=original[j+2]
          }
        }else{
          part.set(original.subarray(start,end),used);used+=end-start
        }
      }
    }
    if(dirty && used>0 && used<original.length){
      clipped.clearUpdateRanges();clipped.addUpdateRange(0,used);clipped.needsUpdate=true
    }
    if(used>0 && used<original.length)g.index=clipped
    g.drawRange.count=used
  }
  m.onAfterRender=()=>{g.index=ix;g.drawRange.count=Infinity}
 }
 return targets
}

function trimSunShadow(T,m,shadow,boxes,stride,old){
  // 他の光源、動く葉、独自の深度処理、通常の視野判定には手を加えない。
  const g=m.geometry, ix=g.index, base=T.Object3D.prototype
  if(!shadow?.isDirectionalLightShadow || !m.castShadow || !g.attributes.roomLight ||
     g.attributes.uv || g.morphAttributes.position || !m.intersectsFrustum ||
     m.onBeforeShadow!==base.onBeforeShadow || m.onAfterShadow!==base.onAfterShadow)return
  const standard=m.intersectsFrustum, material=m.material
  const eligible=()=>!m.userData.noTrim && m.geometry===g && m.material===material &&
    !m.customDepthMaterial && !material.displacementMap && !material.wireframe &&
    g.index===ix && g.drawRange.start===0 && g.drawRange.count===Infinity && m.matrixWorld.equals(old)

  // 0面でも描画要求が出るため、全部が外なら要求を出す前に省く。
  const inside=box=>shadow.getFrustum().intersectsBox(box)
  m.intersectsFrustum=function(view){
    return standard.call(this,view) && (view!==shadow.getFrustum() || !eligible() || boxes.some(inside))
  }

  const flags=new Uint8Array(boxes.length), source=ix.array
  let compact=null, used=0
  m.onBeforeShadow=(renderer,object,camera,lightCamera,geometry,depth,group)=>{
    if(lightCamera!==shadow.camera || object!==m || geometry!==g || group || !eligible())return
    // 画面の面番号・裏面判定は共有しない。影の範囲が変わった区画だけ再転送する。
    let changed=false
    for(let i=0;i<boxes.length;i++){
      const draw=inside(boxes[i])?1:0
      if(flags[i]!==draw){flags[i]=draw;changed=true}
    }
    if(changed){
      used=0
      for(let i=0;i<flags.length;i++)if(flags[i])used+=Math.min(stride,source.length-i*stride)
      if(!used || used===source.length)return
      if(!compact)compact=new T.BufferAttribute(new source.constructor(source.length),1).setUsage(T.DynamicDrawUsage)
      let offset=0
      for(let i=0;i<flags.length;i++)if(flags[i]){
        const start=i*stride
        compact.array.set(source.subarray(start,start+stride),offset)
        offset+=stride
      }
      compact.clearUpdateRanges()
      compact.addUpdateRange(0,used)
      compact.needsUpdate=true
    }
    if(!used || used===source.length)return
    g.index=compact
    g.drawRange.count=used
  }
  m.onAfterShadow=()=>{
    if(compact && g.index===compact){
      g.index=ix
      g.drawRange.count=Infinity
    }
  }
}
