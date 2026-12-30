export const summerBendHead = `
  vec2 trailDelta = vEarth.xz-uTrailJoin.xy;
  vec3 trailTone=vec3(0.);
  bool westTrail = vFinish==3. && trailDelta.x> -245. && trailDelta.x< -68.
    && trailDelta.y> -33. && trailDelta.y<26.;
  bool summerBend = uTrailSummer && !uRoadSnow && (westTrail || (trailDelta.y > -22.
    && ((vFinish==3. && dot(trailDelta,trailDelta)<9216.)
     || (vFinish==0. && dot(trailDelta,trailDelta)<484.))));
  `;
export const summerBendSoil = `
      if(summerBend){
        float reach=length(trailDelta);
        // 主道と脇道が重なる三角形では、近い方の中心から測る。分岐の中央に草の筋を残さない。
        if(reach<5.){
          vec2 a=trailDelta-uTrailArms.xy*max(0.,dot(trailDelta,uTrailArms.xy));
          vec2 b=trailDelta-uTrailArms.zw*max(0.,dot(trailDelta,uTrailArms.zw));
          vec2 c=trailDelta-uTrailJoin.zw*max(0.,dot(trailDelta,uTrailJoin.zw));
          float overlap=.5-min(length(c),min(length(a),length(b)))/2.288;
          dist=mix(max(0.,overlap),dist,smoothstep(3.6,5.,reach));
        }
        // 二本の濃い筋は合流点で途切れ、中央に踏み固めた土を残す。
        float joinFade=smoothstep(2.8,6.,reach);
        float wear=1.-smoothstep(.036,.135,abs(dist-.3+.046*(soil.x-.5)));
        vec3 trailEarth=sand*grit*(.79+.21*smoothstep(.012,.15,dist)-.108*wear*joinFade);
        // 粒の間に十センチ前後の色むらを挟み、左右をそろえずに芝へ戻す。
        vec2 tufts=texture2D(uRipple,vEarth.xz*.081).rg;
        float margin=clamp(.083+.12*(soil.x-.5)+.122*(tufts.g-.5)+.081*(grain.y-.5),.031,.166);
        float clear=smoothstep(max(0.,margin-.065),margin+.068,dist);
        vec3 grass=texture2D(uTrailGround,(vEarth.xz-uTrailUV.xy)*uTrailUV.zw).rgb;
        grass*=.99+.21*(grain.x-.5)+.13*(tufts.x-.5);
        vec3 track=mix(grass,trailEarth,clear);
        // 脇道は手前の淡い色を残し、合流までの約20mで同じ土の色へ移る。
        float amount=vFinish==0. ? 1.-smoothstep(3.,22.,reach)
          : (1.-smoothstep(76.,96.,reach))*smoothstep(-22.,-12.,trailDelta.y);
        if(westTrail){
          // 中央の土と踏み跡の濃さは元のまま。西端では隣の道に入る前に芝を弱める。
          track=mix(grass,mix(diffuseColor.rgb,trailEarth,amount),clear);
          amount=smoothstep(-244.,-235.,trailDelta.x);
        }
        trailTone=vec3(amount,1.-joinFade,1.-clear);
        diffuseColor.rgb=mix(vFinish==0. ? trailBase : diffuseColor.rgb,track,amount);
      }`;
