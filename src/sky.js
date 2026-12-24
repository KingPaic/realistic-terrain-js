// The sky of the viewer: sun, haze, high clouds, and a layer of low clouds that hangs at a real height, so the highest mountains stand out above it.
//   const s = TerrainSky.create(gl); s.ground(t); s.back(view); ... the land ...; s.low(view)
// view: { X, Y, Z: the axes of the camera, g, a: its opening and its shape, eye, m: the matrix, ex: vertical exaggeration, time }
(function (root) {
  'use strict';
  const HAZE = [.62, .72, .8], SUN = 'normalize(vec3(-.6,.62,-.5))', SIZE = 48, STEPS = 110;
  /** a small block of cloud that repeats on every side: red the large puffs, green the small ones */
  function puffs() {
    const hash = (x, y, z, k) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1440662683) + Math.imul(k, 974634577) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
    const layer = (n, k) => { const p = new Float32Array(n * n * n * 3), o = new Float32Array(SIZE ** 3); for (let z = 0, i = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let e = 0; e < 3; e++) p[i++] = hash(x, y, z, k + e);
      for (let z = 0, i = 0; z < SIZE; z++) for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++, i++) { const X = x * n / SIZE, Y = y * n / SIZE, Z = z * n / SIZE, a = X | 0, b = Y | 0, c = Z | 0; let m = 9; for (let w = -1; w < 2; w++) for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) { const j = (((c + w + n) % n * n + (b + v + n) % n) * n + (a + u + n) % n) * 3, dx = a + u + p[j] - X, dy = b + v + p[j + 1] - Y, dz = c + w + p[j + 2] - Z, d = dx * dx + dy * dy + dz * dz; if (d < m) m = d; } o[i] = 1 - Math.min(1, Math.sqrt(m)); } return o; };
    const A = layer(3, 1), B = layer(6, 5), C = layer(12, 9), out = new Uint8Array(SIZE ** 3 * 2); for (let i = 0; i < A.length; i++) { out[i * 2] = 255 * (A[i] * .58 + B[i] * .28 + C[i] * .14); out[i * 2 + 1] = 255 * (B[i] * .5 + C[i] * .5); } return out;
  }
  function create(gl) {
    const make = (v, f) => { const p = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(k); gl.shaderSource(h, '#version 300 es\nprecision highp float;precision highp sampler3D;' + s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) console.error('sky: ' + gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); const at = {}; return { p, u: k => k in at ? at[k] : at[k] = gl.getUniformLocation(p, k) }; };
    const NEED = `uniform sampler3D puff;uniform float time;const vec3 L=${SUN},haze=vec3(${HAZE});`;
    const back = make('out vec2 q;void main(){q=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(q,1.,1.);}', `in vec2 q;out vec4 o;uniform vec3 X,Y,Z;uniform vec2 lens;uniform float some;${NEED}
      float high(vec2 p){return texture(puff,vec3(p,.2)).r*.62+texture(puff,vec3(p*2.7+.3,.6)).r*.26+texture(puff,vec3(p*7.1,.1)).g*.12;}
      void main(){vec3 d=normalize(X*q.x*lens.x+Y*q.y*lens.y-Z);float up=max(d.y,0.);vec3 k=mix(haze,vec3(.20,.40,.70),1.-exp(-up*3.4));float s=max(0.,dot(d,L));
      k+=vec3(1.,.86,.62)*(pow(s,6.)*.10+pow(s,60.)*.22)+vec3(1.,.96,.86)*smoothstep(.99955,.9998,s)*1.2;
      if(d.y>.015){vec2 p=d.xz/(d.y+.09);float far_=smoothstep(.015,.16,d.y);
        float w=texture(puff,vec3(p*vec2(.05,.16)+time*.0004,.8)).r*texture(puff,vec3(p*vec2(.17,.55)+.4,.3)).r;k=mix(k,vec3(.95,.97,1.),smoothstep(.16,.42,w)*.5*far_);
        vec2 c=p*.115+vec2(time*.0011,time*.0005);float n=high(c),t=mix(.58,.46,some),e=smoothstep(t,t+.13,n);if(e>.003){float lit=clamp(.62+(n-high(c+L.xz*.018))*4.5,0.,1.),thick=smoothstep(t+.05,t+.26,n);vec3 body=mix(vec3(.60,.67,.76),vec3(1.,.985,.95),lit*(1.-.35*thick));body+=vec3(1.,.9,.7)*pow(s,14.)*.25*(1.-thick);k=mix(k,mix(haze,body,far_),e*.93*far_);}}
      o=vec4(k,1.);}`);
    // the low clouds have a real volume: along every line of sight the shader walks through their layer, and stops where the line meets the ground
    const low = make('out vec2 q;void main(){q=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(q,0.,1.);}', `in vec2 q;out vec4 o;uniform mat4 m;uniform vec3 X,Y,Z,eye,slab;uniform vec2 lens;uniform vec4 box;uniform float some,air;uniform sampler2D land;${NEED}
      float body(vec3 p,float h){vec3 c=vec3(p.xz/box.z+time*vec2(.0022,.0009),h*.16+time*.0006);return texture(puff,c).r*.78+texture(puff,c*vec3(3.3,3.3,2.)+.37).g*.30-pow(h,1.7)*.30-smoothstep(.16,0.,h)*.22;}
      void main(){vec3 d=normalize(X*q.x*lens.x+Y*q.y*lens.y-Z);vec3 lo=vec3(-box.x*1.1,slab.x,-box.y*1.1),hi=vec3(box.x*1.1,slab.y,box.y*1.1),i=1./(sign(d+1e-9)*max(abs(d),1e-6)),a=(lo-eye)*i,b=(hi-eye)*i,c=min(a,b),e=max(a,b);
      float from=max(max(c.x,max(c.y,c.z)),box.w*.006),to=min(e.x,min(e.y,e.z));if(to<=from)discard;
      float thick=slab.y-slab.x,dt=max((to-from)/float(STEPS),thick*.03),x=from+dt*fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.9898,78.233)))*43758.5453),left=1.,first=-1.,mean=0.,sum=0.,sun=max(0.,dot(d,L));vec3 k=vec3(0.);
      for(int n=0;n<STEPS;n++){if(x>to||left<.02)break;vec3 p=eye+d*x;vec2 uv=p.xz/box.xy*.5+.5;float h=(p.y-slab.x)/thick,g=textureLod(land,uv,0.).r*slab.z;if(p.y<g)break;
        float wide=textureLod(land,uv,5.).r*slab.z,near=smoothstep(slab.x*.30,slab.x*.78,wide);
        if(near>0.){vec2 w=max(abs(uv-.5)-.5,0.);float t=mix(.54,.40,some)+.10*(1.-near)+.30*(.5-textureLod(puff,vec3(p.xz/box.z*.21+time*.0007,.45),0.).r),v=body(p,h),r=smoothstep(t,t+.17,v)*near*(1.-smoothstep(0.,.05,max(w.x,w.y)))*smoothstep(-.02,.22,(p.y-g)/thick)*smoothstep(box.w*.006,box.w*.05,x);
          if(r>.004){float al=1.-exp(-r*dt/thick*7.),lit=clamp(.50+.42*h+(v-body(p+L*box.z*.05,min(1.,h+.12)))*1.6,0.,1.);k+=left*al*(mix(vec3(.63,.69,.77),vec3(1.,.985,.955),lit)+vec3(1.,.9,.72)*pow(sun,10.)*.18*(1.-r));mean+=left*al*x;sum+=left*al;left*=1.-al;if(first<0.&&sum>.04)first=x;}}
        x+=dt;}
      if(first<0.)discard;k/=sum;mean/=sum;k=mix(k,haze,air>0.?.35*smoothstep(air*.7,air*2.6,mean):.9*(1.-exp(-pow(mean/-air,1.35)*.6)));vec4 z=m*vec4(eye+d*first,1.);gl_FragDepth=clamp(z.z/z.w*.5+.5,0.,1.);o=vec4(k,sum);}`.replace(/STEPS/g, STEPS));
    const vao = gl.createVertexArray(), noise = gl.createTexture(), land = gl.createTexture(); let made = false, info = null;
    const bind = p => { gl.useProgram(p.p); gl.bindVertexArray(vao); gl.activeTexture(gl.TEXTURE0 + 16); gl.bindTexture(gl.TEXTURE_2D, land); gl.activeTexture(gl.TEXTURE0 + 17); gl.bindTexture(gl.TEXTURE_3D, noise); gl.uniform1i(p.u('puff'), 17); if (!made) { made = true; const flip = gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL), multiply = gl.getParameter(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage3D(gl.TEXTURE_3D, 0, gl.RG8, SIZE, SIZE, SIZE, 0, gl.RG, gl.UNSIGNED_BYTE, puffs()); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flip); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, multiply); } };
    return {
      /** once for every map: how high the clouds hang and how many there are, from the seed */
      ground(t) { const { width: W, height: H, heights: z, cellSize: C } = t, top = Math.max(1, t.maxHeight), d = new Float32Array(W * H); for (let i = 0; i < d.length; i++) d[i] = Math.max(0, z[i] / top); gl.activeTexture(gl.TEXTURE0 + 16); gl.bindTexture(gl.TEXTURE_2D, land); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, W, H, 0, gl.RED, gl.FLOAT, d); gl.generateMipmap(gl.TEXTURE_2D); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
        const r = k => Math.abs(Math.sin((t.seed || 1) * k) * 43758.5453) % 1; info = { w: (W - 1) * C / 2, h: (H - 1) * C / 2, top, some: r(7.13), low: !!t.crags || top > 450, puff: Math.max(1500, (W - 1) * C * .17), from: .56 + .10 * r(3.7) }; },
      back(v, some) { bind(back); const u = back.u; gl.uniform3f(u('X'), ...v.X); gl.uniform3f(u('Y'), ...v.Y); gl.uniform3f(u('Z'), ...v.Z); gl.uniform2f(u('lens'), v.a / v.g, 1 / v.g); gl.uniform1f(u('time'), v.time); gl.uniform1f(u('some'), some ? info ? info.some : .5 : -3); gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.bindVertexArray(null); },
      low(v) { if (!info || !info.low) return; bind(low); const u = low.u, a = info.from * info.top * v.ex; gl.uniform1i(u('land'), 16); gl.uniformMatrix4fv(u('m'), false, v.m); gl.uniform3f(u('X'), ...v.X); gl.uniform3f(u('Y'), ...v.Y); gl.uniform3f(u('Z'), ...v.Z); gl.uniform2f(u('lens'), v.a / v.g, 1 / v.g); gl.uniform3f(u('eye'), ...v.eye); gl.uniform3f(u('slab'), a, a + .22 * info.top * v.ex, info.top * v.ex); gl.uniform4f(u('box'), info.w, info.h, info.puff, info.w * 2); gl.uniform1f(u('some'), info.some); gl.uniform1f(u('time'), v.time); gl.uniform1f(u('air'), v.air);
        const cull = gl.isEnabled(gl.CULL_FACE); if (cull) gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true); gl.disable(gl.BLEND); if (cull) gl.enable(gl.CULL_FACE); gl.bindVertexArray(null); }
    };
  }
  root.TerrainSky = { create }; if (typeof module !== 'undefined' && module.exports) module.exports = root.TerrainSky;
})(typeof globalThis !== 'undefined' ? globalThis : this);
