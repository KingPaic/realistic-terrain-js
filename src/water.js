// Shallow water on the graphics card, only for looking: rain falls everywhere, runs downhill in eight directions, gathers into rivers, fills hollows.
// Flow between two cells follows the simplified shallow water equations with Manning friction (Bates, Horritt and Fewtrell, 2010), written here from the formula.
(function (root) {
  'use strict';
  const HEAD = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;uniform sampler2D Z,D,F,G;uniform float dt,rain,dx;uniform ivec2 size;
const ivec2 A[8]=ivec2[8](ivec2(1,0),ivec2(0,1),ivec2(-1,0),ivec2(0,-1),ivec2(1,1),ivec2(-1,1),ivec2(-1,-1),ivec2(1,-1));
bool outside(ivec2 p){return p.x<1||p.y<1||p.x>=size.x-1||p.y>=size.y-1;}
`;
  // new flow out of each cell, m3/s, never more than the water it holds
  const FLOW = HEAD + `layout(location=0) out vec4 a;layout(location=1) out vec4 b;
void main(){ivec2 p=ivec2(gl_FragCoord.xy);float z=texelFetch(Z,p,0).r,d=texelFetch(D,p,0).r;vec4 q[2]=vec4[2](texelFetch(F,p,0),texelFetch(G,p,0)),r[2]=vec4[2](vec4(0.),vec4(0.));float sum=0.;
if(z>0.&&d>1e-5&&!outside(p))for(int i=0;i<8;i++){ivec2 n=p+A[i];float y=texelFetch(Z,n,0).r,e=texelFetch(D,n,0).r,l=i<4?dx:dx*1.4142,w=dx*.5,h=max(z+d,y+e)-max(z,y);if(h<1e-5)continue;h=min(h,d);
float s=(z+d-y-e)/l,o=q[i/4][i%4],f=max(0.,(o+9.81*h*w*dt*s)/(1.+9.81*dt*.0025*(o/w)/pow(h,2.3333)));r[i/4][i%4]=f;sum+=f;}
float k=min(1.,d*dx*dx/max(1e-9,sum*dt));a=r[0]*k;b=r[1]*k;}`;
  const DEPTH = HEAD + `uniform vec3 src;out vec4 o;
void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec4 s=texelFetch(D,p,0);if(outside(p)||texelFetch(Z,p,0).r<=0.){o=vec4(0.);return;}
vec4 a=texelFetch(F,p,0),b=texelFetch(G,p,0);float t=a.x+a.y+a.z+a.w+b.x+b.y+b.z+b.w,i=0.;vec2 v=vec2(a.x-a.z+.707*(b.x-b.y-b.z+b.w),a.y-a.w+.707*(b.x+b.y-b.z-b.w));
for(int k=0;k<8;k++){ivec2 n=p-A[k];i+=(k<4?texelFetch(F,n,0):texelFetch(G,n,0))[k%4];}
float sp=length(vec2(p)-src.xy)<1.6?src.z/(8.*dx*dx):0.;o=vec4(max(0.,s.r+dt*((i-t)/(dx*dx)+rain+sp)),mix(s.gb,v,.06),mix(s.a,t,.06));}`;
  // what the viewer reads: how much water runs (logarithm), depth, cutting power, on 8 bits so the card can smooth it
  const VIEW = HEAD + `layout(location=0) out vec4 o;layout(location=1) out vec4 w;
void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec4 s=texelFetch(D,p,0);float z=texelFetch(Z,p,0).r,m=0.;for(int k=0;k<8;k++)m=max(m,(z-texelFetch(Z,clamp(p+A[k],ivec2(0),size-1),0).r)/(k<4?dx:dx*1.4142));
o=vec4(clamp(log2(max(1.,s.a/(rain*4e4)))/10.,0.,1.),clamp(s.r/8.,0.,1.),clamp(sqrt(s.a*m)/7.,0.,1.),1.);vec2 v=length(s.gb)>1e-6?normalize(s.gb):vec2(0.);w=vec4(v*.5+.5,0.,1.);}`;
  function create(gl) {
    if (!gl.getExtension('EXT_color_buffer_float')) return null;
    const vs = `#version 300 es
void main(){gl_Position=vec4(vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.,0.,1.);}`, sh = (k, s) => { const o = gl.createShader(k); gl.shaderSource(o, s); gl.compileShader(o); return o; };
    const program = s => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, s)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('water: ' + gl.getProgramInfoLog(p)); const u = {}; for (const k of ['Z', 'D', 'F', 'G', 'dt', 'rain', 'dx', 'size', 'src']) u[k] = gl.getUniformLocation(p, k); return { p, u }; };
    const P = [FLOW, DEPTH, VIEW].map(program), empty = gl.createVertexArray(); let w = 0, h = 0, T = null, fb = null, now = 0, dx = 25, spring = [-9, -9, 0];
    const texture = (f, ty, ff, wd, ht) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, f, wd, ht, 0, ff, ty, null); const n = ty === gl.FLOAT ? gl.NEAREST : gl.LINEAR; for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, n], [gl.TEXTURE_MAG_FILTER, n], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
    const target = list => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); list.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); gl.drawBuffers(list.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); return f; };
    const free = () => { if (!T) return; for (const t of [T.z, T.view, T.way, ...T.d, ...T.f.flat()]) gl.deleteTexture(t); for (const f of [...fb.d, ...fb.f, fb.v]) gl.deleteFramebuffer(f); T = null; };
    const run = (q, target, src, dt, rain) => { gl.useProgram(q.p); gl.bindFramebuffer(gl.FRAMEBUFFER, target); src.forEach((t, i) => { gl.activeTexture(gl.TEXTURE4 + i); gl.bindTexture(gl.TEXTURE_2D, t); }); ['Z', 'D', 'F', 'G'].forEach((k, i) => gl.uniform1i(q.u[k], 4 + i)); gl.uniform1f(q.u.dt, dt); gl.uniform1f(q.u.rain, rain); gl.uniform1f(q.u.dx, dx); gl.uniform2i(q.u.size, w, h); if (q.u.src) gl.uniform3fv(q.u.src, spring); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    return {
      // heights: metres on a map with 25 m cells; the water already there stays, so it follows a land that changes
      land(z, W, H, cell) { gl.activeTexture(gl.TEXTURE4); if (W !== w || H !== h || !T) { free(); w = W; h = H; const F = () => texture(gl.RGBA32F, gl.FLOAT, gl.RGBA, w, h), B = () => texture(gl.RGBA8, gl.UNSIGNED_BYTE, gl.RGBA, w, h); T = { z: texture(gl.R32F, gl.FLOAT, gl.RED, w, h), d: [F(), F()], f: [[F(), F()], [F(), F()]], view: B(), way: B() }; fb = { d: T.d.map(t => target([t])), f: T.f.map(target), v: target([T.view, T.way]) }; gl.bindFramebuffer(gl.FRAMEBUFFER, null); } dx = cell; gl.bindTexture(gl.TEXTURE_2D, T.z); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RED, gl.FLOAT, z); },
      spring(s) { spring = s || [-9, -9, 0]; },   // a river that comes from outside the map: cell x, cell y, m3/s
      dry() { free(); w = h = 0; },
      step(n, dt, rain, storm) { if (!T) return; gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(empty); gl.viewport(0, 0, w, h); for (let i = 0; i < n; i++) { const o = now ^ 1; run(P[0], fb.f[o], [T.z, T.d[now], ...T.f[now]], dt, rain); run(P[1], fb.d[o], [T.z, T.d[now], ...T.f[o]], dt, rain * (storm || 1)); now = o; } run(P[2], fb.v, [T.z, T.d[now], ...T.f[now]], dt, rain); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.enable(gl.DEPTH_TEST); gl.bindVertexArray(null); },
      bind(unit) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, T ? T.view : null); gl.activeTexture(gl.TEXTURE1 + unit); gl.bindTexture(gl.TEXTURE_2D, T ? T.way : null); return !!T; },
      read() { const o = new Float32Array(w * h * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, fb.d[now]); gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, o); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return o; }
    };
  }
  root.TerrainWater = { create };
})(typeof globalThis !== 'undefined' ? globalThis : this);
