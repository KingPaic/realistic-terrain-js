// A hundred strange things, hidden by the lakes, in the woods and up in the mountains.
//   const list = TerrainOddities.place(map)   -> [{ id, kind, name, x, y (cells), a (heading), home }], always the same for the same map
//   TerrainOddities.mesh(kind)                -> { positions, normals, colors, indices, size }, in metres, standing on 0
// The Earth is cut into squares of 400 m, and the square decides what is hidden there and where: two maps of real places that overlap hide the same things. An invented map gets its place on the Earth from seed and type.
(function (root) {
  'use strict';
  const people = typeof module !== 'undefined' && module.exports ? require('./people.js') : root.TerrainPeople, hyp = Math.hypot, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  // S x,y,z, rx,ry,rz: a ball round its middle. B x,y,z, w,h,d, turn: a box on its base. C x,y,z, r0,r1,h, lean along x, lean along z: a cone or a column on its base. T x,y,z, R,r, axis: a ring
  // @8 in front: eight times around. | in front: also on the other side. The last letter is the colour
  const INK = { w: [240, 240, 236], k: [28, 28, 32], r: [206, 44, 40], o: [238, 130, 34], y: [250, 206, 46], g: [70, 150, 62], b: [48, 98, 190], p: [122, 66, 170], m: [238, 120, 170], n: [120, 80, 48], s: [142, 140, 134], d: [78, 80, 86], t: [44, 164, 160], c: [236, 220, 184], l: [214, 168, 56], i: [190, 198, 206], f: [226, 176, 142], v: [160, 220, 120], a: [150, 214, 240] };
  const LAKE = `Giant rubber duck/S0,1.1,0,1.6,1.1,1.2y;S.9,2.5,0,.75,.75,.75y;S1.7,2.4,0,.4,.12,.3o;|S1.4,2.75,.42,.1,.1,.1k;S-1.4,1.6,0,.5,.4,.4y
Bathtub with a periscope/S0,.8,0,1.3,.7,.8w;C0,.95,0,1.2,1.2,.1a;@4C.8,0,.4,.1,.1,.4l;C-.3,.9,0,.1,.1,1.7d;C-.3,2.5,0,.13,.13,.5d,90
Sea serpent/T0,0,0,1,.3gz;T-2.3,0,0,.8,.25gz;C1.9,0,0,.35,.25,2.2g,12;S2.5,2.4,0,.6,.32,.35g;|S2.7,2.65,.2,.1,.1,.1y;@1S3,2.3,0,.15,.05,.2r
Message in a huge bottle/C0,0,0,.7,.7,2t;C0,2,0,.7,.25,.5t;C0,2.5,0,.25,.25,.6t;C0,3.1,0,.2,.24,.35n;C0,.3,0,.3,.3,1.4c
Piano for frogs/B0,.8,0,2.4,.5,1.5k;@4C.8,0,.5,.09,.07,.8k;B.6,.85,.9,2,.12,.4w;S.4,1.55,0,.35,.25,.3g;|S.6,1.8,.15,.09,.09,.09y;S-.7,1.5,.1,.28,.2,.25v
Submarine that took a wrong turn/S0,1.2,0,2.6,.9,.9y;C0,1.9,0,.45,.4,.8y;C.1,2.6,0,.06,.06,.8d;T-2.7,1.2,0,.45,.1rx;|S1.2,1.4,.72,.25,.25,.15a;|S.3,1.4,.82,.25,.25,.15a
Toilet with a view/C0,0,0,.35,.45,.6w;C0,.6,0,.55,.55,.12w;B-.6,.6,0,.35,.9,.8w;S-.6,1.6,.2,.08,.08,.08l;C0,.7,0,.35,.35,.03a
Walking fish/S0,1.6,0,1.1,.7,.4o;S-1.3,1.7,0,.35,.7,.08o;|C.1,0,.25,.09,.1,1.1f;|B.2,0,.25,.45,.12,.2k;|S.75,1.8,.3,.14,.14,.08w;|S.8,1.8,.36,.07,.07,.05k
Umbrella for a giant/C0,0,0,.07,.07,3.4n;C0,3,0,2,.1,.9r;@6S1.9,3,0,.12,.12,.12w;S0,3.95,0,.12,.12,.12l
Octopus hat stand/S0,1.7,0,.8,1,.8p;@8C.6,0,0,.1,.25,1p,-28;|S.7,1.9,.3,.17,.2,.17w;|S.84,1.9,.3,.08,.1,.08k;C0,2.6,0,.8,.8,.08k;C0,2.65,0,.5,.5,.7k
Lighthouse for ants/C0,0,0,.5,.35,.7w;C0,.7,0,.35,.3,.6r;C0,1.3,0,.3,.25,.6w;C0,1.9,0,.35,.35,.08d;C0,1.98,0,.18,.18,.3y;C0,2.28,0,.3,.02,.3r
Tap that hangs from nothing/C0,2.2,0,.3,.3,.9i,90;C1,1.7,0,.22,.25,.7i;C0,2.4,0,.08,.08,.5i;@4C.25,2.9,0,.09,.09,.25r,90;C1,.1,0,.4,.12,1.6a
Paper boat of stone/C0,.3,0,.2,1,.7w;B0,.3,0,2.4,.5,.7w;C0,.8,0,.8,.03,1.5w;C1.5,.6,0,.3,.05,.7w,60;C-1.5,.6,0,.3,.05,.7w,-60
Giant's goldfish bowl/S0,1.2,0,1.3,1.15,1.3a;T0,2.25,0,.75,.1iy;S.3,1.3,1.2,.4,.25,.2o;S-.2,1.3,1.25,.2,.3,.05o
Pink flamingo in boots/|C0,0,.2,.05,.05,1.7m;|C0,0,.2,.16,.13,.5g;S0,2,0,.8,.45,.45m;C.7,2,0,.12,.09,1.2m,8;S.95,3.3,0,.25,.2,.17m;S1.25,3.2,0,.2,.07,.08k
Anchor grown like a tree/C0,0,0,.16,.12,2.6d;T0,2.9,0,.3,.08dz;B0,2.2,0,1.5,.16,.2n;T0,.9,0,.95,.14dz;@4S.9,2.5,0,.3,.2,.3g
Frog king/S0,.7,0,.9,.7,.8g;S.5,1.4,0,.6,.42,.6g;|S.7,1.8,.35,.2,.22,.2w;|S.85,1.85,.35,.1,.12,.1k;|S.2,.25,.8,.6,.25,.3v;C.4,1.8,0,.25,.32,.3l;|C.4,2.08,.24,.07,.01,.22l;C.64,2.08,0,.07,.01,.22l;C.16,2.08,0,.07,.01,.22l
Diver's helmet/S0,.9,0,.85,.9,.85l;C0,0,0,1,.8,.3l;T.8,.95,0,.4,.08nx;S.72,.95,0,.2,.35,.35a;|S0,1,.8,.3,.3,.12a;S0,1.8,0,.2,.12,.2l
Teapot spring/S0,1,0,1.1,.85,1.1b;C.9,.8,0,.25,.12,1.1b,40;T-1.2,1,0,.45,.1bz;C0,1.75,0,.6,.4,.15w;S0,2,0,.17,.17,.17w;C1.6,.05,0,.3,.1,1.5a
Crocodile postbox/C0,0,0,.45,.45,1.4r;S0,1.5,0,.5,.35,.5r;S.8,1.1,0,.75,.16,.28g;S.8,.8,0,.7,.13,.25g;|S.35,1.35,.2,.12,.14,.12y;@1B.8,.92,0,1,.09,.35w
Snail with a caravan/S.2,.35,0,1.8,.35,.45c;B-.3,.65,0,1.7,1.2,1.2w;B-.3,1.05,0,1.72,.3,1.22t;S-.3,1.85,0,.9,.25,.65i;|C1.7,.5,.15,.05,.04,.8c,12;|S1.87,1.35,.15,.1,.1,.1k
Doughnut mooring/T0,1.3,0,1,.45nz;T0,1.33,.12,1,.42mz;@1S.9,1.7,.5,.07,.07,.07y;S-.7,2,.5,.07,.07,.07b;S.2,2.4,.5,.07,.07,.07g;S-.9,.9,.5,.07,.07,.07w;S.5,.5,.5,.07,.07,.07r
Chess knight at sea/C0,0,0,.8,.75,.3k;C0,.3,0,.7,.35,.4k;C0,.7,0,.42,.4,1.2k,10;S.35,2,0,.75,.35,.3k;S0,2.2,0,.35,.5,.25k;|C.05,2.5,.14,.1,.02,.35k;|S.5,2.15,.26,.07,.07,.07w
Alarm clock for fish/C0,1.1,-.25,1,1,.5r,0,90;S0,1.1,.27,.85,.85,.05w;|S0,2.2,0,.1,.1,.1i;S-.55,2.05,0,.35,.25,.3l;S.55,2.05,0,.35,.25,.3l;B0,1.1,.3,.07,.65,.05k;B.2,1.08,.3,.45,.07,.05k;C-.5,0,0,.07,.1,.4i;C.5,0,0,.07,.1,.4i
Ice cream iceberg/C0,0,0,.1,.75,1.8n;S0,2,0,.85,.7,.85m;S0,2.8,0,.68,.6,.68w;S0,3.45,0,.5,.45,.5t;S0,3.95,0,.16,.16,.16r
Fishing rod fishing a rod/C0,0,0,.05,.03,3n,35;C1.7,1.5,0,.01,.01,1i;C1.7,.6,0,.04,.02,1n,60;S.1,.4,0,.2,.2,.12d;B-.5,0,.6,.5,.45,.4r
Lobster telephone/B0,0,0,1,.4,.8k;C0,.4,0,.35,.3,.12w;S0,.85,0,.75,.2,.22r;|S.9,.9,.25,.3,.13,.17r;@3S-.8,.8,0,.2,.12,.25r;|C.6,1,.1,.02,.02,.6r,30
Moon that fell in/S0,.8,0,1.3,1.3,1.3c;S.7,1.6,.5,.3,.25,.3s;S-.6,1.5,.7,.25,.2,.25s;S.3,.8,1.2,.25,.25,.1s;C0,1.9,0,.03,.03,1.1i;B.35,2.5,0,.65,.4,.03r
Swan with a jet engine/S0,.8,0,1.4,.65,.7w;C1,.9,0,.17,.12,1.3w,10;S1.35,2.3,0,.32,.22,.2w;S1.7,2.25,0,.2,.06,.1o;|C-1.2,1.3,.7,.28,.22,1.2i,90;|S-1.2,1.3,.7,.12,.25,.25o
Whale tail in the grass/C0,0,0,.6,.22,2b;|S0,2.2,.7,.25,.2,.8b;|S.1,2.35,1.2,.2,.15,.35b;T0,.02,0,.9,.12ay
Beach chair for a mouse/B0,.25,0,.8,.06,.4r;B-.5,.25,0,.06,.6,.4w;@4C.3,0,.15,.02,.02,.25n;C.1,0,.5,.02,.02,1.2n;C.1,1.1,.5,.6,.03,.25y
Coral crown/C0,0,0,.8,.9,.4r;@7C.8,.3,0,.12,.05,1.2m,14;@7S1.1,1.5,0,.14,.14,.14l;S0,.6,0,.4,.4,.4a
Plug of the lake/C0,0,0,1.1,.9,.5k;T0,.75,0,.3,.07iz;T0,1.25,0,.25,.06ix;T0,1.7,0,.25,.06iz;T0,2.15,0,.25,.06ix;T0,2.6,0,.25,.06iz
Mermaid's mailbox/C0,0,0,.08,.08,1.2n;B0,1.2,0,.9,.4,.5t;C-.45,1.6,0,.25,.25,.9t,90;B.3,1.7,.3,.05,.5,.05r;S0,1.4,.27,.2,.15,.05c;S.6,.2,.4,.3,.18,.25m`;
  const WOOD = `Gnome who guards nothing/C0,0,0,.35,.28,.7b;S0,.95,0,.25,.25,.25f;S.12,.75,0,.22,.3,.2w;C0,1.1,0,.28,.02,.75r;|B.1,0,.14,.3,.12,.16k
Door without a house/B0,0,0,1.2,2.3,.12n;B-.68,0,0,.16,2.5,.2w;B.68,0,0,.16,2.5,.2w;B0,2.35,0,1.52,.16,.2w;|S.42,1.1,.12,.08,.08,.08l
Mushroom flats/C0,0,0,.5,.4,1.6c;S0,1.8,0,1.5,.75,1.5r;@6S1,2.15,0,.2,.12,.2w;B.42,0,0,.1,.8,.45n;S.44,1.2,0,.08,.15,.15y;C-1.6,0,.8,.25,.2,.8c;S-1.6,.9,.8,.7,.4,.7o
Flying saucer, parked/S0,1.3,0,2.4,.35,2.4i;S0,1.65,0,.9,.6,.9a;@3C1.1,0,0,.07,.07,1.2d;@10S2.1,1.35,0,.13,.13,.13y
Telephone box of leaves/B0,0,0,1,.2,1g;@4B.42,.2,.42,.14,2.1,.14g;B0,2.3,0,1.05,.3,1.05g;B0,1.1,0,.3,.6,.2k;S0,2.65,0,.35,.15,.35v
Bear that is a sofa/B0,.3,0,1,.4,2.2n;B-.5,.3,0,.4,1.2,2.2n;|S0,.75,1.15,.55,.3,.25n;S-.45,1.8,0,.45,.45,.5n;|S-.45,2.2,.35,.12,.18,.18n;|S-.05,1.9,.18,.06,.06,.06k;S0,1.72,0,.12,.1,.12k
Upside down tree/C0,0,0,.35,.5,2.6n;@7C.35,2.5,0,.14,.03,1.3n,38;S0,.1,0,1.3,.35,1.3g
Television showing static/B0,.7,0,1.4,1.1,.8n;B0,.82,.4,1.05,.85,.06a;@4C.5,0,.25,.05,.05,.7k;C.05,1.8,0,.02,.02,.9i,25;C-.05,1.8,0,.02,.02,.9i,-25;S.6,1.4,.42,.06,.06,.04l
Suit of armour having a rest/B0,0,0,.6,.5,.6n;S0,.95,0,.38,.5,.42i;S0,1.65,0,.24,.3,.24i;B.2,1.62,0,.1,.05,.3k;|C.3,.45,.18,.14,.12,.6i,90;|C.85,0,.18,.11,.13,.5i;|C0,.6,.48,.1,.12,.7i;C0,1.9,0,.05,.16,.3r
Hedgehog of pencils/S0,.6,0,1,.55,.7n;S1,.5,0,.3,.22,.25c;S1.3,.5,0,.07,.07,.07k;@9C.4,.8,0,.06,.06,.8y,35;@9C.65,1.5,0,.06,.01,.17k,35;@5C.12,1,0,.06,.06,.9r,8
Clock that lost its hands/C0,0,0,.5,.45,.3n;B0,.3,0,.6,2,.4n;S0,2.4,0,.55,.55,.25l;S0,2.4,.2,.45,.45,.1w;B0,1,.21,.3,.9,.03k;S0,1.1,.24,.12,.12,.03l
Owl as big as a car/S0,1.3,0,.95,1.3,.95n;S.35,1.1,0,.7,.95,.7c;|S.75,2.05,.35,.2,.32,.32y;|S.92,2.05,.35,.08,.15,.15k;C.95,1.7,0,.12,.02,.3o,150;|C.2,2.4,.5,.2,.02,.5n
Stairs to nowhere/B-1,0,0,.4,.35,1.2s;B-.6,0,0,.4,.7,1.2s;B-.2,0,0,.4,1.05,1.2s;B.2,0,0,.4,1.4,1.2s;B.6,0,0,.4,1.75,1.2s;B1,0,0,.4,2.1,1.2s;B1,2.1,0,.35,.04,.9r
Cage for a cloud/C0,.4,0,.8,.8,.1l;@12C.78,.4,0,.03,.03,1.7l;C0,2.1,0,.8,.1,.5l;T0,2.75,0,.15,.04lz;S0,1.2,0,.45,.3,.4w;S.25,1.35,.1,.25,.22,.25w;C0,0,0,.3,.1,.4l
Fox made of bricks/B0,.5,0,1.4,.55,.5o;@4B.5,0,.17,.16,.5,.14o;B.95,.85,0,.55,.45,.5o;B1.3,.88,0,.3,.2,.25w;|C.85,1.3,.17,.13,.01,.3o;B-1,.75,0,.8,.3,.3o;B-1.45,.78,0,.3,.24,.24w
Giant acorn helmet/S0,.9,0,.75,.95,.75n;S0,1.4,0,.88,.5,.88d;C0,1.85,0,.08,.05,.35n;B.72,.8,0,.1,.12,.6k
Swing for two ghosts/|C-0,0,1.3,.08,.08,2.8n;C0,2.8,-1.4,.07,.07,2.8n,0,90;|C0,.6,.4,.015,.015,2.2d;|C0,.6,.9,.015,.015,2.2d;|B0,.55,.65,.35,.06,.65r;|C0,.6,.65,.3,.2,.6w;|S0,1.25,.65,.22,.25,.22w;|S.2,1.3,.58,.04,.06,.04k
Beetle with headlights/S0,.7,0,1.4,.65,.95t;S1.3,.6,0,.45,.35,.55k;|S1.65,.7,.3,.1,.16,.16y;@6C1,0,.2,.05,.06,.6k,-20;B0,1.33,0,1.8,.03,.05k
Library of one book/B0,.6,0,1.3,.35,1b;B.05,.65,.03,1.25,.25,1w;C0,0,0,.5,.2,.6n;C0,.95,0,.05,.05,.35c;S0,1.38,0,.05,.1,.05o
Totem of vegetables/C0,0,0,.45,.5,.7o;@6C.1,.65,0,.05,.02,.4g,25;S0,1.3,0,.5,.45,.5r;S0,2,0,.4,.5,.4p;C0,2.45,0,.2,.1,.2g;S0,2.9,0,.35,.35,.35v;|S.42,1.4,.18,.08,.08,.08w;|S.36,2.1,.15,.07,.07,.07y
Sleeping cat of moss/S0,.45,0,1.3,.5,.9g;S.9,.5,.4,.45,.35,.42g;C.8,.75,.6,.13,.01,.3v;C1.05,.75,.3,.13,.01,.3v;T-.2,.25,.2,1.1,.17vy
Candle on a birthday stump/C0,0,0,.9,.8,.7n;C0,.7,0,.8,.8,.15m;@6C.5,.85,0,.05,.05,.6w;@6S.5,1.53,0,.05,.1,.05y;C0,.85,0,.08,.08,.9r;S0,1.85,0,.08,.15,.08o
Robot picking flowers/B0,.7,0,.7,.9,.6i;B0,1.65,0,.5,.45,.5i;|S.26,1.9,.12,.07,.07,.07r;|C0,0,.18,.1,.1,.7d;C0,2.1,0,.02,.02,.35d;S0,2.45,0,.06,.06,.06r;|C0,.75,.38,.07,.07,.8d;C.45,.8,.38,.02,.02,.7g;S.45,1.55,.38,.14,.1,.14m;S.45,1.6,.38,.06,.1,.06y
Spider knitting/S0,1.2,0,.6,.5,.55k;S.65,1.15,0,.3,.28,.3k;@8C.5,1.1,0,.05,.04,1.1k,50;@8C1.33,0,0,.03,.05,1.85k,-1;|S.9,1.25,.12,.06,.06,.06r;B1.2,.2,0,.1,.8,.6m
Treasure chest with legs/B0,.6,0,1.2,.6,.8n;C-.6,1.2,0,.4,.4,1.2n,90;B0,.6,.41,.18,.6,.03l;|C.3,0,.25,.08,.09,.6f;|B.38,0,.25,.36,.1,.16r;|C-.35,0,.25,.08,.09,.6f;|B-.27,0,.25,.36,.1,.16r;S0,1.15,.44,.09,.09,.05l
Carousel for squirrels/C0,0,0,1.4,1.4,.2r;C0,.2,0,.1,.1,1.8l;C0,1.9,0,1.5,.1,.7y;@6C1.1,.2,0,.025,.025,1.7l;@6S1.1,.8,0,.28,.16,.12w;@6S1.1,1.05,.2,.09,.09,.12w
Pumpkin carriage/S0,1.2,0,1.1,.85,.95o;@8S.6,1.2,0,.6,.8,.3o;|T.8,.45,.8,.4,.07lz;|T-.8,.45,.8,.4,.07lz;C0,1.95,0,.1,.06,.35g;|S0,1.3,.93,.3,.35,.08k
Hand coming up/C0,0,0,.4,.35,1f;S0,1.3,0,.25,.55,.55f;C0,1.7,-.38,.12,.1,.7f;C0,1.75,-.13,.12,.1,.9f;C0,1.75,.13,.12,.1,.95f;C0,1.7,.38,.12,.1,.65f;C0,1.1,.5,.14,.1,.7f,0,40
Wizard's lost hat/C0,0,0,1.3,1.3,.08p;C0,.08,0,.75,.35,1.1p;C0,1.15,0,.36,.02,.95p,30;@5S.6,.6,0,.1,.1,.1y;T0,.15,0,.72,.07ly
Egg that is about to hatch/S0,1.2,0,.95,1.3,.95c;@7S.75,1.6,0,.14,.1,.14t;C.2,2.2,0,.1,.3,.4c;S.1,2.6,0,.25,.3,.25v;|S.3,2.7,.12,.07,.07,.07k
Lamp post with a heart/C0,0,0,.18,.1,.4k;C0,.4,0,.06,.06,2.5k;|S0,3.1,.18,.12,.24,.26r;C0,2.55,0,.02,.33,.5r
Picnic of the invisible/B0,.6,0,1.6,.08,1.1n;@4C.6,0,.4,.05,.05,.6n;C.3,.68,.2,.2,.25,.05w;C-.4,.68,-.2,.2,.25,.05w;C-.1,1.3,.1,.05,.08,.15b;S.2,1.5,-.1,.13,.08,.1y;S-.5,1.7,.2,.1,.1,.1r
Badger astronaut/C0,.3,0,.4,.32,.8w;S0,1.4,0,.42,.42,.42a;S.05,1.38,0,.3,.28,.26k;S.25,1.4,0,.12,.26,.08w;|C0,0,.18,.15,.15,.4w;|C0,.5,.4,.1,.11,.6w;B-.4,.45,0,.3,.7,.5i;B.36,.75,0,.05,.25,.3r`;
  const PEAK = `Head that looks at the sky/B0,0,0,.9,.6,1s;B0,.6,0,.8,1.5,.85s;B.45,1,0,.35,.6,.25s;B.42,1.62,0,.25,.2,.85s;|B.05,.9,.48,.3,.8,.12s;B.4,.75,0,.18,.12,.5d;B0,2.1,0,.7,.35,.8r
Refrigerator in the snow/B0,0,0,.8,1.9,.8w;B.41,1.2,0,.03,.03,.74d;C.46,1.35,.28,.03,.03,.35i;C.46,.6,.28,.03,.03,.45i;S0,1.95,0,.42,.13,.42w;S.42,.9,-.15,.03,.07,.07r
Yeti's slippers/|S0,.2,.5,.9,.25,.38b;|S-.35,.4,.5,.45,.3,.36w;|S.6,.45,.5,.13,.13,.13w
Goat on a pole/C0,0,0,.12,.1,3s;C0,3,0,.35,.35,.1s;S0,3.7,0,.55,.3,.25w;@4C.12,3.1,.1,.04,.05,.45w;S.6,4,0,.24,.18,.15w;|C.55,4.1,.1,.05,.01,.45n,-25;C.75,3.65,0,.01,.07,.2c
Sun lounger with skis/B0,.4,0,1.9,.08,.7y;C-.75,.4,0,.04,.04,.9y,-35;@4C.7,0,.25,.04,.04,.4n;|C1.3,0,.3,.05,.05,2r,-5;|S1.1,2,.3,.12,.15,.05r
Gramophone of the wind/B0,0,0,1,.5,1n;C0,.5,0,.42,.42,.06k;C-.35,.5,0,.05,.06,.9l;C-.35,1.3,0,.08,.75,1.2l,45
Dragon tooth/C0,0,0,.6,.45,.9c,6;C.1,.9,0,.45,.22,.9c,14;C.32,1.75,0,.22,.02,.8c,24;T0,.1,0,.62,.14my
Weather machine/B0,0,0,1.2,.9,.9t;C-.3,.9,0,.12,.12,.7i;S-.3,1.95,0,.5,.3,.4w;C.35,.9,0,.06,.06,1.4i;T.35,2.4,0,.25,.05yx;S.35,2.4,0,.15,.15,.15y;S.62,.6,.2,.04,.15,.15w;S.62,.6,-.2,.04,.15,.15r
Penguin a long way from home/S0,.85,0,.5,.8,.5k;S.18,.8,0,.38,.65,.4w;S0,1.7,0,.32,.32,.32k;C.28,1.7,0,.08,.01,.3o,95;|S.22,1.8,.13,.06,.06,.06w;|S.2,.06,.22,.28,.08,.17o;|S0,.95,.5,.2,.5,.07k;T0,1.45,0,.3,.07ry
Throne for nobody/B0,0,0,1.3,.4,1.3s;B0,.4,0,.9,.4,.9r;B-.5,.4,0,.2,2,1.1l;|B0,.4,.5,.9,.7,.15l;|S-.5,2.5,.45,.13,.13,.13r;S-.5,2.6,0,.18,.18,.18b
Cannon that fires flowers/C-.7,.6,0,.3,.22,1.9d,65;|T-.1,.45,.45,.4,.08nz;@6S1.3,1.6,.18,.13,.13,.13m;S1.25,1.55,0,.13,.13,.13y;S-.8,.6,0,.3,.3,.3d
Letterbox of the clouds/C0,0,0,.05,.05,3.3s;B0,3.3,0,.6,.4,.4r;S.3,.1,.2,.4,.13,.3w;S0,3.85,0,.6,.2,.4w;B.31,3.5,0,.02,.05,.28k
Mammoth in roller skates/S0,1.7,0,1.3,.95,.8n;S1.3,2.1,0,.6,.65,.55n;C1.75,.5,0,.09,.2,1.6n;|C1.6,1.3,.3,.1,.03,1.1w,50;@4C.7,.3,.42,.22,.26,1n;@4B.7,.15,.42,.55,.14,.3r;@4S.9,.1,.42,.1,.1,.1y;@4S.5,.1,.42,.1,.1,.1y;|S1.1,2.2,.55,.3,.4,.07n
Radio telescope of a shepherd/C0,0,0,.6,.3,1.2w;C0,1.3,0,.15,1.5,.6i,25;C.2,1.4,0,.03,.03,1.5d,25;S.85,2.75,0,.1,.1,.1r;C-1.2,0,.6,.25,.15,.6w;S-1.2,.65,.6,.12,.12,.12k
Bell with no church/|B0,0,.8,.2,2.4,.2n;B0,2.4,0,.25,.2,2n;C0,1.2,0,.65,.35,.8l;S0,2,0,.35,.2,.35l;S0,1.15,0,.13,.13,.13d
Rocket built from pans/C0,.5,0,.5,.5,1.7i;C0,2.2,0,.5,.03,.9r;@3B.6,.1,0,.6,.8,.06r;S.48,1.7,0,.08,.2,.2a;C0,.2,0,.4,.25,.3d;|C0,1.2,.48,.04,.04,.6n,0,90
Bed of the mountain king/B0,.3,0,2.4,.35,1.6n;B0,.6,0,2.3,.25,1.5b;B-1.2,.3,0,.15,1.5,1.7l;B-.8,.85,0,.5,.18,1.1w;@4C1.1,0,.7,.1,.1,.4l;B.4,.84,0,1.4,.05,1.52r
Snowman in summer/S0,.6,0,.7,.65,.7w;S0,1.5,0,.5,.48,.5w;S0,2.2,0,.35,.35,.35w;C.3,2.2,0,.06,.01,.4o,95;|S.3,2.33,.14,.09,.07,.09k;C0,2.45,0,.6,.6,.04y;C0,2.48,0,.3,.28,.25y
Vending machine/B0,0,0,1,2,.8r;B-.15,.8,.41,.6,1,.03a;B0,.25,.41,.6,.25,.03k;S.35,1.3,.42,.06,.06,.03l;C-.3,.9,.44,.05,.05,.2g;C-.15,.9,.44,.05,.05,.2o;C0,.9,.44,.05,.05,.2b;C-.3,1.3,.44,.05,.05,.2y;C-.15,1.3,.44,.05,.05,.2m
Camel with three humps/S0,1.7,0,1.3,.5,.45c;S-.8,2.2,0,.35,.45,.3c;S0,2.25,0,.35,.5,.3c;S.75,2.2,0,.35,.45,.3c;@4C.85,0,.22,.09,.12,1.5c;C1.2,1.7,0,.18,.13,1.2c,15;S1.65,2.95,0,.38,.2,.18c;|S1.6,3.1,.15,.05,.05,.05k
Compass that points down/C0,.6,-.15,1,1,.3l,0,90;S0,.6,.16,.88,.88,.04w;C0,.6,.22,.12,.01,.75s;C0,.6,.22,.12,.01,.75r,180;S0,1.75,0,.18,.2,.1l
Penny farthing/T.3,.95,0,.9,.05kz;@1T-.95,.3,0,.27,.04kz;C.3,1.85,0,.04,.04,.45i,-8;C-.95,.35,0,.04,.04,1.9r,40;S.05,1.95,0,.25,.07,.12n;B.25,2.3,0,.05,.05,.8k;S.3,.95,0,.1,.1,.1i
Chameleon rainbow/S0,.7,0,1.1,.45,.3g;S-.5,.75,0,.4,.42,.31y;S.35,.75,0,.35,.43,.31t;S1.1,.85,0,.45,.3,.26p;T-1.4,.6,0,.35,.11rz;|S1.25,1,.2,.13,.13,.13o;@4C.5,0,.2,.07,.07,.5b
Stone that wears glasses/S0,.8,0,1.1,.9,1s;T1.05,1,.36,.28,.045kx;T1.05,1,-.36,.28,.045kx;B1.08,1,0,.05,.05,.2k;|C-.1,1.02,.98,.03,.03,1.1k,85
Tiny opera house/C0,0,0,1.3,1.3,.25c;@8C1,.25,0,.09,.08,1w;C0,1.25,0,1.2,1.2,.15c;S0,1.4,0,.95,.7,.95t;S0,2.15,0,.1,.18,.1l
Ladder for the moon/|C-0,0,.28,.05,.05,4.2n,12;B.1,.5,0,.06,.06,.55n;B.21,1,0,.06,.06,.55n;B.32,1.5,0,.06,.06,.55n;B.42,2,0,.06,.06,.55n;B.53,2.5,0,.06,.06,.55n;B.63,3,0,.06,.06,.55n;B.74,3.5,0,.06,.06,.55n;S1.3,4.4,0,.2,.45,.2y
Eagle with a briefcase/S0,1.5,0,.4,.65,.4n;S.1,2.25,0,.25,.27,.23w;C.3,2.25,0,.09,.01,.25y,110;|S-.1,1.5,.42,.25,.6,.1n;|C0,.7,.15,.05,.05,.4y;C0,0,0,.5,.35,.75s;B.55,.75,.35,.2,.4,.6k;B.45,1.32,0,.05,.35,.1r
Gate of two spoons/|C0,0,1.1,.12,.09,2.8i;|S0,3.2,1.1,.1,.55,.38i;B0,2.6,0,.1,.1,2.2i
Banana sundial/C0,0,0,1.2,1.2,.2s;@12B1.05,.2,0,.2,.03,.05k;T-.6,.25,0,.95,.2yz
Dice of a giant/B0,0,0,1.4,1.4,1.4w,20;B1.6,0,1,1,1,1r,50;S0,1.4,0,.17,.03,.17k;S1.45,1,.8,.12,.03,.12w;S1.75,1,1.2,.12,.03,.12w
Cuckoo in a rock/S0,1,0,1,1.1,.95s;B.8,.7,0,.35,.9,.7n;C.85,1.6,0,.6,.05,.4r;C.9,1.15,0,.03,.03,.7i,85;S1.65,1.3,0,.22,.17,.15b;C1.85,1.3,0,.05,.01,.17y,95
Astronomer's armchair/B0,.3,0,1,.35,1p;B-.45,.3,0,.25,1.3,1.1p;|B0,.3,.55,1,.65,.2p;C.9,0,0,.04,.04,1.1n;C.6,.9,0,.09,.14,1.1l,50;@4C.35,0,.35,.06,.06,.3n
World's smallest volcano/C0,0,0,1.5,.35,1.4d;C0,1.38,0,.3,.3,.06o;S0,1.6,0,.15,.25,.15r;@3S.65,1,0,.1,.35,.12o;S.1,2.1,0,.25,.2,.25s;S.2,2.5,.1,.35,.25,.35s`;
  // how they are called when somebody finds them: Italian, badly spoilt on purpose, in the order of the lists above
  const NICKS = `Paperotta Galleggiona/Vascozza Spiona/Serpentozzo Spaghettone/Bottigliozza Chiacchierona/Pianofrotte Gracidante/Sottomarinzo Smarrito/Gabinozzo Panoramico/Pescione Camminozzo/Ombrellazzo Gigantozzo/Polpozzo Cappellaio/Farozzo Formicoso/Rubinozzo Volantino/Barchetta Pietrosona/Bocciona Pescerossa/Fenicozzo Stivalato/Ancorozza Fogliuta/Ranocchione Maestosso/Scafandrozzo Pensatore/Teieruga Sorgentina/Coccopostino Mordilettere/Lumacamper Lentone/Ciambellozza Ormeggiona/Cavallozzo Scaccomatto/Svegliapesci Drindrillo/Gelatozzo Icebergoso/Cannozza Pescacanne/Aragostofono Prontissimo/Lunozza Cascatona/Cignozzo Turbino/Codabalena Prataiola/Sdraiotto Topesco/Coronozza Corallina/Tappone Lagunone/Cassettozza Sirenosa/
Gnomozzo Fannullone/Portozza Senzacasa/Fungondominio Affittasi/Discozzo Volantone Parcheggiato/Cabinozza Frondosa/Orsodivano Abbracciotto/Alberozzo Sottosopra/Televisozza Frizzantina/Armaturozza Pennichella/Ricciomatita Temperino/Orologiozzo Smemorozzo/Gufonzo Macchinone/Scalozza Vannullà/Gabbianuvola Sofficiona/Volpozza Mattonella/Ghiandelmo Capoccione/Altalenozza Buuh/Scarafanale Abbagliozzo/Bibliotechina Monolibro/Totemone Minestrozzo/Gattomuschio Ronfozzo/Candelozza Compleannosa/Robottino Fiorellozzo/Ragnozza Sferruzzona/Forzierozzo Gambalesta/Giostrozza Scoiattolosa/Zuccarrozza Mezzanottina/Manozza Salutona/Cappellozzo Stregonzo/Uovozzo Quasiquasi/Lampiozzo Cuoricione/Picniccozzo Invisibilino/Tassonauta Spazialozzo/
Testozza Guardinsù/Frigorozzo Nevosone/Pantofoloni Yetosi/Capretta Pilastrina/Sdraiosci Abbronzozzo/Grammofonzo Ventoso/Dentozzo Dragonesco/Meteomacchinozza Piovicchia/Pinguozzo Fuoristrada/Tronozzo Nessunesco/Cannonzo Petaloso/Bucanuvole Postalozza/Mammutto Rotellone/Parabolozza Pecoreccia/Campanozza Dindondona/Razzopadella Friggistelle/Lettozzo Montanaro/Pupazzozzo Accaldato/Merendozza Automaticona/Cammellozzo Trigobbo/Bussolozza Giuppersù/Biciclozza Ruotona/Camaleozzo Arcobalengo/Sassozzo Occhialuto/Operozza Tascabilina/Scalaluna Lunghissimona/Aquilozza Ragioniera/Cucchiaioni Portonazzi/Bananorologio Solarozzo/Dadozzi Gigantoni/Cucùsasso Puntualozzo/Poltronomo Stellozzo/Vulcanino Borbottozzo`.replace(/\n/g, '').split('/');
  const KINDS = [['lake', LAKE], ['wood', WOOD], ['mountain', PEAK]].flatMap(([home, s]) => s.split('\n').map(l => { const i = l.indexOf('/'); return { home, name: l.slice(0, i), parts: l.slice(i + 1) }; })).map((k, i) => ({ ...k, nick: NICKS[i] }));

  // ---------- the shapes
  const ALTAR = 'C0,0,0,58,58,.6s;C0,.6,0,45,45,1.4c;C0,2,0,31.5,31.5,1.6s;C0,3.6,0,20,20,1.8c;C0,5.4,0,9.5,9.5,2l', RINGS = [[51.5, .6], [38.3, 2], [25.8, 3.6], [14.8, 5.4], [5, 7.4]];   // for each rarity: metres from the middle, height of the step
  const made = new Map(); function mesh(kind) {   // -1: the altar
    if (made.has(kind)) return made.get(kind); const pos = [], nor = [], col = [], idx = []; let size = 0, foot = 0;
    const add = (P, N, F, ink, mv) => { const o = pos.length / 3; for (let i = 0; i < P.length; i++) { const p = mv(P[i], 1), n = mv(N[i], 0), l = hyp(...n) || 1; pos.push(...p); nor.push(n[0] / l, n[1] / l, n[2] / l); col.push(...ink, 255); size = Math.max(size, hyp(p[0], p[1], p[2])); if (p[1] < .4) foot = Math.max(foot, hyp(p[0], p[2])); } for (const f of F) idx.push(o + f); };
    const grid = (n, m, at) => { const P = [], N = [], F = []; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const [p, q] = at(i / n, j / m); P.push(p); N.push(q); } for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; F.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); } return [P, N, F]; }, TAU = Math.PI * 2, D = Math.PI / 180;
    const FORM = { S: v => { const [x, y, z, a, b, c] = v; return grid(14, 9, (u, w) => { const f = u * TAU, g = (w - .5) * Math.PI, d = [Math.cos(g) * Math.cos(f), Math.sin(g), Math.cos(g) * Math.sin(f)]; return [[x + d[0] * a, y + d[1] * b, z + d[2] * c], [d[0] / a, d[1] / b, d[2] / c]]; }); },
      T: (v, axis) => { const [x, y, z, R, r] = v, turn = p => axis === 'y' ? p : axis === 'x' ? [p[1], p[2], p[0]] : [p[0], p[2], p[1]]; return grid(22, 8, (u, w) => { const f = u * TAU, g = w * TAU, n = turn([Math.cos(f) * Math.cos(g), Math.sin(g), Math.sin(f) * Math.cos(g)]), p = turn([Math.cos(f) * (R + r * Math.cos(g)), r * Math.sin(g), Math.sin(f) * (R + r * Math.cos(g))]); return [[x + p[0], y + p[1], z + p[2]], n]; }); },
      C: v => { const [x, y, z, a, b, h, lx = 0, lz = 0] = v, cx = Math.cos(lx * D), sx = Math.sin(lx * D), cz = Math.cos(lz * D), sz = Math.sin(lz * D), mv = p => { let [i, j, k] = p; [i, j] = [i * cx + j * sx, j * cx - i * sx]; [k, j] = [k * cz + j * sz, j * cz - k * sz]; return [i, j, k]; }, n = a > 5 ? 64 : 14, rows = [[0, 0, 0, -1], [a, 0, 0, -1], [a, 0, h, a - b], [b, h, h, a - b], [b, h, 0, 1], [0, h, 0, 1]]; const P = [], N = [], F = []; rows.forEach(([r, t, k, q]) => { for (let i = 0; i <= n; i++) { const f = i / n * TAU, p = mv([Math.cos(f) * r, t, Math.sin(f) * r]); P.push([x + p[0], y + p[1], z + p[2]]); N.push(mv([Math.cos(f) * k, q, Math.sin(f) * k])); } }); for (const j of [0, 2, 4]) for (let i = 0; i < n; i++) { const o = j * (n + 1) + i; F.push(o, o + n + 1, o + 1, o + 1, o + n + 1, o + n + 2); } return [P, N, F]; },
      B: v => { const [x, y, z, w, h, d, a = 0] = v, c = Math.cos(a * D), s = Math.sin(a * D), P = [], N = [], F = []; for (const [n, u, t] of [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 1, 0], [0, 0, -1]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [0, 0, 1], [-1, 0, 0]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [1, 0, 0], [0, -1, 0]]]) { const o = P.length; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = [0, 1, 2].map(k => (n[k] + u[k] * i + t[k] * j) / 2 * [w, h, d][k]); P.push([x + p[0] * c - p[2] * s, y + h / 2 + p[1], z + p[0] * s + p[2] * c]); N.push([n[0] * c - n[2] * s, n[1], n[0] * s + n[2] * c]); } F.push(o, o + 1, o + 2, o, o + 2, o + 3); } return [P, N, F]; } };
    for (const part of (kind < 0 ? ALTAR : KINDS[kind].parts).split(';')) { const m = /^(?:@(\d+)|(\|))?([SBCT])([-\d.,]+?)([a-z])(?:([xyz])|,([-\d.,]+))?$/.exec(part); if (!m) throw new Error('A part that cannot be read: ' + part); const v = (m[4] + (m[7] ? ',' + m[7] : '')).split(',').map(Number), [P, N, F] = FORM[m[3]](v, m[6]), ink = INK[m[5]], n = +(m[1] || 1);
      for (let k = 0; k < n; k++) { const c = Math.cos(k / n * TAU), s = Math.sin(k / n * TAU); add(P, N, F, ink, p => [p[0] * c - p[2] * s, p[1], p[0] * s + p[2] * c]); } if (m[2]) add(P, N, F, ink, p => [p[0], p[1], -p[2]]); }
    foot = Math.max(.5, foot) + .25; const [P, N, F] = FORM.C([0, -9, 0, foot * 1.3, foot, 9.04]), tall = size; add(P, N, F, [118, 112, 98], p => p);   // a low base of stone: on a slope nothing hangs in the air
    const out = { positions: new Float32Array(pos), normals: new Float32Array(nor), colors: new Uint8Array(col), indices: new Uint16Array(idx), size: tall, foot }; made.set(kind, out); return out;
  }

  // ---------- where they hide
  const hash = (...v) => { let h = 2166136261; for (const x of v) { h = Math.imul(h ^ (x | 0), 16777619); h = Math.imul(h ^ h >>> 15, 2246822519); h ^= h >>> 13; } return h >>> 0; }, dice = (...v) => { let s = hash(...v); return () => { s = s + 0x6D2B79F5 | 0; let q = Math.imul(s ^ s >>> 15, 1 | s); q = q + Math.imul(q ^ q >>> 7, 61 | q) ^ q; return ((q ^ q >>> 14) >>> 0) / 4294967296; }; };
  const ORDER = (() => { const r = dice(77), l = KINDS.map((_, i) => i); for (let i = l.length - 1; i; i--) { const j = r() * (i + 1) | 0; [l[i], l[j]] = [l[j], l[i]]; } return l; })();
  // how rare: 50 common, 25 uncommon, 15 rare, 7 epic, 3 legendary; the weight is that of each single thing. In invented maps, which anybody can make by the hundred, the last two are rarer still
  const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary'], WEIGHTS = { real: [60, 22, 12, 5, 1], invented: [60, 22, 12, 2, .25] }, TOP = { legendary: ['Sea serpent', 'Flying saucer, parked', 'Mammoth in roller skates'], epic: ['Moon that fell in', 'Swan with a jet engine', 'Pumpkin carriage', 'Hand coming up', 'Submarine that took a wrong turn', 'Dragon tooth', 'Throne for nobody'] };
  let count = 0; for (const i of ORDER) { const k = KINDS[i]; k.rarity = TOP.legendary.includes(k.name) ? 4 : TOP.epic.includes(k.name) ? 3 : count < 50 ? 0 : count < 75 ? 1 : 2; if (k.rarity < 3) count++; }
  const table = w => { let s = 0; return KINDS.map(k => s += w[k.rarity]); }, TABLES = { real: table(WEIGHTS.real), invented: table(WEIGHTS.invented) }, draw = (r, sums) => { const roll = r() * sums[99]; return Math.min(99, sums.findIndex(s => roll < s)); };
  // what a point of the map is good for: 'no' where nothing can stand
  function eye(t) {
    const { width: W, height: H, cellSize: C, heights: z } = t, P = t.people, B = Math.max(64, C), dash = Math.max(30, C / 3), parks = [], cells = new Map(), key = (x, y) => Math.floor(y * C / B) * 100003 + Math.floor(x * C / B), put = (x, y, o) => { const k = key(x, y), l = cells.get(k); l ? l.push(o) : cells.set(k, [o]); };
    // the wall of a dam, as people.js builds it
    for (const k of t.lakes || []) if (k.kind === 'reservoir' && k.dir) { const [dx, dy] = k.dir, wide = 6.5 + .72 * ((k.deepest || 0) + 8), a = -(k.left + .6) * C, l = (k.left + k.right + 1.2) * C, n = Math.ceil(l / 30), o = (s, e) => [k.x * C + dx * s - dy * e, k.y * C + dy * s + dx * e]; for (let i = 0; i < n; i++) { const p = o(wide / 2, a + l * i / n), q = o(wide / 2, a + l * (i + 1) / n); put(p[0] / C, p[1] / C, [...p, q[0] - p[0], q[1] - p[1], wide / 2 + 12]); } }
    if (P) { for (const [x, y, q] of P.empty || []) put(x, y, [x * C, y * C, 0, 0, q + 5]); for (const b of P.buildings) put(b.x, b.y, [b.x * C, b.y * C, 0, 0, hyp(b.width, b.depth) / 2 + 5]); for (const [l, w0] of [[P.roads, 9], [P.streets, 5], [P.feet || [], 2]]) for (const o of l) for (let i = 1; i < o.points.length; i++) { const a = o.points[i - 1], b = o.points[i], d = hyp(b[0] - a[0], b[1] - a[1]) * C, n = Math.max(1, Math.ceil(d / dash)); for (let k = 0; k < n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, y = a[1] + (b[1] - a[1]) * k / n; put(x, y, [x * C, y * C, (b[0] - a[0]) * C / n, (b[1] - a[1]) * C / n, (o.width || w0) / 2 + 4]); } } for (const a of P.areas || []) { if (a.kind !== 'park' || C > 60) { put(a.x, a.y, [a.x * C, a.y * C, 0, 0, hyp(a.width, a.depth) / 2 + 2]); continue; }
        // in a park there is room, but not in the pond, in the fountain, on the walks or among the games
        const G = people.garden(a), c = Math.cos(a.angle), s = Math.sin(a.angle), at = p => [a.x * C + c * p[0] - s * p[1], a.y * C + s * p[0] + c * p[1]], spot = (p, r) => { const q = at(p); put(q[0] / C, q[1] / C, [...q, 0, 0, r]); }; parks.push([a.x * C, a.y * C, c, s, a.width / 2, a.depth / 2]); spot(G.hub, G.hubR + 5); for (const p of [G.pond, G.play, ...G.beds]) if (p) spot(p, p[2] + 5); for (const l of G.walks) for (let k = 1; k < l.length; k++) { const p = at(l[k - 1]), q = at(l[k]); put(p[0] / C, p[1] / C, [...p, q[0] - p[0], q[1] - p[1], 4]); } }
      for (const g of P.grounds || []) if (g.kind === 'pool') for (const l of g.rings) { const m = l.reduce((e, p) => [e[0] + p[0] / l.length, e[1] + p[1] / l.length], [0, 0]); put(m[0], m[1], [m[0] * C, m[1] * C, 0, 0, Math.min(60, Math.max(...l.map(p => hyp(p[0] - m[0], p[1] - m[1]) * C))) + 5]); } }
    const wet = (x, y) => { const i = Math.round(y) * W + Math.round(x); return t.heights[i] < .8 && !(t.datum > 0) || t.lakeLevel && t.lakeLevel[i] >= 0; }, high = Float32Array.from(z).sort(), top = high[high.length * .72 | 0], low = high[high.length * .1 | 0], streams = new Map(); (t.lines || []).forEach(l => l.points.forEach((p, k) => { const q = Math.floor(p[1]) * W + Math.floor(p[0]); streams.set(q, Math.max(streams.get(q) || 0, l.water ? l.water[k] : 2)); }));
    // a real stream is a line on the map: its distance does not depend on the grid
    const runs = new Map(); if (t.real) (t.lines || []).forEach(l => { for (let k = 1; k < l.points.length; k++) { const a = l.points[k - 1], b = l.points[k], q = key(a[0], a[1]), o = [a[0] * C, a[1] * C, (b[0] - a[0]) * C, (b[1] - a[1]) * C, (l.water ? l.water[k] : 2) / 2 + 5]; runs.has(q) ? runs.get(q).push(o) : runs.set(q, [o]); } });
    const hits = (m, X, Y) => { for (let b = -2; b < 3; b++) for (let a = -2; a < 3; a++) for (const o of m.get((Math.floor(Y / B) + b) * 100003 + Math.floor(X / B) + a) || []) { const l = o[2] * o[2] + o[3] * o[3], u = l ? clamp(((X - o[0]) * o[2] + (Y - o[1]) * o[3]) / l, 0, 1) : 0; if (hyp(o[0] + o[2] * u - X, o[1] + o[3] * u - Y) < o[4]) return true; } return false; }, brooks = (X, Y) => hits(runs, X, Y);
    return (x, y) => { if (x < 5 || y < 5 || x > W - 6 || y > H - 6) return 'no'; const X = x * C, Y = y * C, i = Math.round(y) * W + Math.round(x); if (wet(x, y)) return 'no';
      if (t.real) { const n = brooks(X, Y); if (n) return 'no'; } else for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { if (streams.has((Math.floor(y) + b) * W + Math.floor(x) + a)) return 'no'; if (wet(x + a, y + b)) return 'no'; }
      const gx = (z[i + 1] - z[i - 1]) / 2 / C, gy = (z[i + W] - z[i - W]) / 2 / C, slope = hyp(gx, gy); if (slope > .9) return 'no'; let hard = !t.real && slope > .36;
      if (!t.real && t.crags && t.crags.bare) for (const e of [i, i + 1, i - 1, i + W, i - W]) if (t.crags.bare[e] > 60) hard = true;   // bare rock is broken into steps finer than the map
      if (hits(cells, X, Y)) return 'no'; if (hard) return 'steep'; for (const [a, b, c, s, w, d] of parks) { const x = X - a, y = Y - b, u = (x * c + y * s) / w, v = (y * c - x * s) / d; if (u * u + v * v < .7) return 'park'; }
      if (t.lakeLevel) for (let b = -4; b < 5; b++) for (let a = -4; a < 5; a++) if (t.lakeLevel[(Math.round(y) + b) * W + Math.round(x) + a] >= 0) return 'lake';
      const near = [0, 1, -1, W, -W];   // where people live, a wood is what the fields have left of it
      if (t.use && P ? near.every(e => t.use[(i + e) * 4 + 1] / 255 * (1 - t.use[(i + e) * 4 + 2] / 255) > .55) : t.trees && near.every(e => t.trees[i + e] > 90)) return 'wood';
      if (z[i] > top && z[i] - low > 60) return 'mountain'; for (let b = -4; b < 5; b++) for (let a = -4; a < 5; a++) if (wet(x + a, y + b)) return 'shore'; return 'open'; };
  }
  const WORTH = { lake: 5, wood: 4, park: 4, mountain: 4, shore: 3, open: 1, steep: .5 };
  const STEP = .0036;   // degrees of latitude: 400 m
  /** at least one on every map; how large they are drawn: size(map) */
  const scale = t => t.cellSize < 200 ? 1 : t.cellSize / 4;   // on a map of 1000 km things are symbols, as roads and towns are
  function place(t) {
    if (t.cheat) { const n = [0, 0, 0, 0, 0], all = RINGS.map((_, r) => KINDS.filter(k => k.rarity === r).length); return ORDER.slice().sort((a, b) => KINDS[b].rarity - KINDS[a].rarity).map(kind => { const r = KINDS[kind].rarity, a = (n[r]++ + r * .3) / all[r] * 6.2832; return { id: 'altar_' + kind, kind, name: KINDS[kind].name, x: t.cheat.x + Math.cos(a) * RINGS[r][0] / t.cellSize, y: t.cheat.y + Math.sin(a) * RINGS[r][0] / t.cellSize, a, home: 'altar', up: RINGS[r][1] }; }); }
    const list = hide(t); if (list.length) return list;
    // nowhere fits: the first place where something can stand, or else the highest point
    const { width: W, height: H, heights: z } = t, look = eye(t), r = t.real ? dice(Math.round(t.real.lat / STEP), Math.round(t.real.lon / STEP), 3) : dice(+t.seed || 0, W, 3), kind = draw(r, t.real ? TABLES.real : TABLES.invented); let x = -1, y = -1, top = -1; for (let b = 6; b < H - 6 && x < 0; b++) for (let a = 6; a < W - 6; a++) { if (look(a, b) !== 'no') { x = a; y = b; break; } } if (x < 0) for (let i = 0; i < z.length; i++) if (top < 0 || z[i] > z[top]) { top = i; x = i % W; y = i / W | 0; }
    return [{ id: 'only_' + (t.real ? Math.round(t.real.lat / STEP) + '_' + Math.round(t.real.lon / STEP) : [t.type, t.seed, W, Math.round(t.cellSize)].join('_')), kind, name: KINDS[kind].name, x, y, a: r() * 6.2832, home: 'open' }];
  }
  // an invented map gets a place on the Earth too, from its seed and its type: from there on one manager serves both
  function origin(seed, type) { const word = [...String(type)].reduce((s, c) => Math.imul(s, 31) + c.charCodeAt(0) | 0, 7), r = dice(seed | 0, word, 11); return { lon: r() * 360 - 180, lat: r() * 170 - 85 }; }
  function hide(t) {
    const list = [], look = eye(t), { width: W, height: H, cellSize: C } = t, { lat, lon } = t.real || origin(t.seed, t.type), step = STEP * (C > 60 ? Math.round(C / 5.5) : 1), ky = 6371008.8 * Math.PI / 180 / C, kx = ky * Math.cos(lat * Math.PI / 180), X = l => (l - lon) * kx + (W - 1) / 2, Y = l => (lat - l) * ky + (H - 1) / 2, dy = ((H - 1) / 2 - 7) / ky, dx = ((W - 1) / 2 - 7) / kx, head = t.real ? '' : [t.type, t.seed, W, Math.round(C), ''].join('_');
    // the squares of the Earth that lie whole on this map
    for (let j = Math.ceil((lat - dy) / step); (j + 1) * step <= lat + dy; j++) { const round = Math.round(360 / step * Math.max(.02, Math.cos(Math.floor(j * step) * Math.PI / 180))), wide = 360 / round;   // the width changes only from one degree to the next
      for (let i = Math.ceil((lon - dx) / wide); (i + 1) * wide <= lon + dx; i++) { const e = (i % round + round) % round, kind = draw(dice(j, e, 1), t.real ? TABLES.real : TABLES.invented), r = dice(j, e, 5), a = dice(j, e, 9)() * 6.2832, home = KINDS[kind].home; let b = null, m = 0;
        // a real place: the first point where something can stand, since choosing the prettiest would change with the frame. An invented map: the best hidden of the first 60
        for (let k = 0; k < 60; k++) { const u = r(), v = r(), x = X((i + .06 + u * .88) * wide), y = Y((j + .06 + v * .88) * step), q = look(x, y), w = t.real ? 9 : q === home ? 9 : WORTH[q]; if (q === 'no' || w <= m) continue; b = [x, y, q]; m = w; if (m === 9) break; }
        if (b) list.push({ id: head + j + '_' + e, kind, name: KINDS[kind].name, x: b[0], y: b[1], a, home: b[2] }); } }
    if (!t.real) { const hidden = list.filter(o => o.home !== 'open'); if (hidden.length >= 10) return hidden; }   // in the open nothing is hidden
    return list;
  }
  // ---------- on the screen: the thing itself and, once it is found, a column of light with sparks that rise around it
  function create(gl) {
    const prog = (v, f) => { const p = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(k); gl.shaderSource(o, '#version 300 es\nprecision highp float;' + s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); } gl.linkProgram(p); const u = new Map(); return { p, u: k => { if (!u.has(k)) u.set(k, gl.getUniformLocation(p, k)); return u.get(k); } }; };
    const solid = prog(`in vec3 p,n;in vec4 c;uniform mat4 m;uniform vec4 at;uniform float k;out vec3 N,Q,C;void main(){float a=cos(at.w),b=sin(at.w);N=vec3(n.x*a-n.z*b,n.y,n.x*b+n.z*a);Q=at.xyz+k*vec3(p.x*a-p.z*b,p.y,p.x*b+p.z*a);C=c.rgb;gl_Position=m*vec4(Q,1.);}`,
      `in vec3 N,Q,C;uniform vec3 eye;uniform vec4 far;uniform float glow;out vec4 o;void main(){vec3 n=normalize(N),v=normalize(eye-Q),l=normalize(vec3(-.6,.62,-.5));if(dot(n,v)<0.)n=-n;float d=max(0.,dot(n,l));vec3 k=C*(vec3(.36,.40,.47)*(.75+.25*n.y)+vec3(.80,.75,.66)*d)+vec3(.25)*pow(max(0.,dot(reflect(-l,n),v)),24.);k+=C*glow*.35+vec3(1.,.9,.6)*glow*.3*pow(1.-max(0.,dot(n,v)),2.);float s=distance(Q,eye);o=vec4(mix(k,far.rgb,far.w>0.?.35*smoothstep(far.w*.7,far.w*2.6,s):1.-exp(-pow(s/-far.w,1.35))),1.);}`);
    const beam = prog(`uniform mat4 m;uniform vec3 eye;uniform vec4 at;uniform float age,time,k,rare;out vec2 U;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1);vec2 d=eye.xz-at.xz;float s=max(1.,length(d));d/=s;float w=max(at.w*(.45+.17*rare+.05*sin(time*(2.+rare))),s*(.0018+.0005*rare)),H=(k>1.?k*60.:420.)*(1.-exp(-age*1.6));U=vec2(q.x*2.-1.,q.y);gl_Position=m*vec4(at.xyz+vec3(-d.y,0.,d.x)*U.x*w+vec3(0.,q.y*H-.3*k,0.),1.);}`,
      `in vec2 U;uniform vec3 ink;uniform float force,time,rare;out vec4 o;void main(){float x=1.-abs(U.x),w=rare<1.5?.1*sin(U.y*90.-time*5.):rare<2.5?.28*sin(U.y*150.-time*7.):rare<3.5?.40*sin(U.y*120.-time*8.+U.x*5.):.45*sin(U.y*110.-time*9.+U.x*6.)*sin(U.y*70.-time*4.-U.x*6.),k=(x*x*.55+pow(x,9.)*.8)*pow(1.-U.y,1.6)*(.9+w);o=vec4(mix(ink,vec3(1.),pow(x,6.)*.6)*k*force,min(1.,k*.8)*force);}`);
    const spark = prog(`uniform mat4 m;uniform vec3 eye;uniform vec4 at;uniform float age,time,tall,k,rare;out float K;float r(float a){return fract(sin(a*91.7)*4373.5);}void main(){float i=float(gl_VertexID),h=fract(r(i)+time*(.05+.06*r(i+7.))),a=r(i+3.)*6.283+time*(.5+r(i+5.)),R=at.w*(.75+.8*r(i+9.))*(1.+.4*sin(h*9.+i)),b=exp(-age*1.4);R+=b*(1.-exp(-age*5.))*9.*k*r(i+2.);float y=h*16.+b*4.*r(i+4.),big=1.,W=at.w;
if(rare<.5)y=h*7.;                                                                       // common: a few sparks going up
else if(rare<1.5){y=1.5+2.5*sin(time*.6*(.4+r(i+4.))+i)+r(i+8.)*3.;R=W*(1.2+1.6*r(i+9.)+.4*sin(time*.9+i*2.));h=.3+.3*sin(time*2.+i*3.);}   // uncommon: fireflies
else if(rare<2.5){a=h*22.+floor(mod(i,2.))*3.1416+time*.8;R=W*1.25;y=h*22.;big=1.15;}     // rare: two threads winding up
else if(rare<3.5){if(mod(i,3.)<1.){float g=fract(time*.4+floor(mod(i,6.)/3.)*.5);R=W*(1.+g*4.);y=.35;h=g;}else{h=fract(r(i)+time*.32);R=W*(.2+h*(1.5+2.*r(i+3.)));a=r(i+5.)*6.283;y=(5.+8.*r(i+6.))*4.*h*(1.-h)+1.;big=1.3;}}   // epic: a fountain, and rings that open on the ground
else{float m=mod(i,4.);if(m<1.){a=r(i)*6.283+time*1.6;R=W*2.4;y=6.5+.5*sin(a*3.+time*3.);h=.25;big=1.5;}else if(m<2.){a=h*26.+mod(i,3.)*2.094-time*1.2;R=W*(1.7-h*.8);y=h*34.;big=1.4;}else if(m<3.){h=fract(r(i)+time*.22);y=26.*(1.-h);R=W*(1.+3.*r(i+3.));a=r(i+5.)*6.283+h;big=1.7;}else{h=fract(r(i)+time*.5);R=W*(.3+3.4*h);a=r(i+5.)*6.283;y=1.+7.*r(i+6.)*4.*h*(1.-h);}}   // legendary: a crown, three threads, falling stars, a burst
vec3 q=at.xyz+vec3(cos(a)*R,y*k,sin(a)*R);gl_Position=m*vec4(q,1.);K=smoothstep(0.,.08,h)*(1.-h)*(.55+.45*sin(time*7.+i));gl_PointSize=clamp(big*tall*k*(.10+.12*r(i+6.))/max(1.,gl_Position.w),1.5,26.);}`,
      `in float K;uniform vec3 ink;uniform float force;out vec4 o;void main(){float d=length(gl_PointCoord-.5)*2.;o=vec4(mix(ink,vec3(1.),.15)*max(0.,1.-d)*max(0.,1.-d)*2.2*K*force,0.);}`);
    const none = gl.createVertexArray(), kept = new Map(), model = kind => { let q = kept.get(kind); if (q) return q; const M = mesh(kind), vao = gl.createVertexArray(); gl.bindVertexArray(vao); [['p', M.positions, 3, gl.FLOAT, false], ['n', M.normals, 3, gl.FLOAT, false], ['c', M.colors, 4, gl.UNSIGNED_BYTE, true]].forEach(([k, d, n, type, unit]) => { const l = gl.getAttribLocation(solid.p, k); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, type, unit, 0, 0); }); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, M.indices, gl.STATIC_DRAW); gl.bindVertexArray(null); kept.set(kind, q = { vao, n: M.indices.length, foot: M.foot }); return q; };
    const HUES = [[.80, .90, 1], [.40, 1, .55], [.35, .65, 1], [.78, .45, 1], [1, .70, .18]];   // by rarity
    /** list: [{ kind, a, X, Y, Z (metres), away (from the eye), age (seconds since it was found, below 0: not yet), near }] */
    return function draw(list, v) {
      gl.enable(gl.DEPTH_TEST); gl.useProgram(solid.p); gl.uniformMatrix4fv(solid.u('m'), false, v.m); gl.uniform3f(solid.u('eye'), ...v.eye); gl.uniform4f(solid.u('far'), ...v.far); const k = v.k || 1; gl.uniform1f(solid.u('k'), k);
      for (const o of list) if (o.away < 1100 * k) { const q = model(o.kind); gl.bindVertexArray(q.vao); gl.uniform4f(solid.u('at'), o.X, o.Y, o.Z, o.a); gl.uniform1f(solid.u('glow'), o.age >= 0 && o.near ? .5 + .5 * Math.exp(-o.age) : 0); gl.drawElements(gl.TRIANGLES, q.n, gl.UNSIGNED_SHORT, 0); }
      if (v.altar) { const q = model(-1); gl.bindVertexArray(q.vao); gl.uniform4f(solid.u('at'), ...v.altar, 0); gl.uniform1f(solid.u('glow'), 0); gl.drawElements(gl.TRIANGLES, q.n, gl.UNSIGNED_SHORT, 0); }
      const lit = list.filter(o => o.age >= 0); if (lit.length) { gl.bindVertexArray(none); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); for (const [g, small] of [[beam, false], [spark, true]]) { gl.useProgram(g.p); gl.uniformMatrix4fv(g.u('m'), false, v.m); gl.uniform3f(g.u('eye'), ...v.eye); gl.uniform1f(g.u('time'), v.time); if (small) gl.uniform1f(g.u('tall'), v.tall); for (const o of lit) { if (small && o.away > 500 * k) continue; const rare = KINDS[o.kind].rarity; gl.uniform1f(g.u('rare'), rare); gl.uniform1f(g.u('k'), k); gl.uniform4f(g.u('at'), o.X, o.Y, o.Z, k * model(o.kind).foot * (small ? .9 : 1.1)); gl.uniform1f(g.u('age'), o.age); gl.uniform3f(g.u('ink'), ...HUES[KINDS[o.kind].rarity]); gl.uniform1f(g.u('force'), o.near ? 1 : .5); gl.bindVertexArray(none); gl.drawArrays(small ? gl.POINTS : gl.TRIANGLE_STRIP, 0, small ? [36, 60, 150, 260, 480][rare] : 4); } } gl.depthMask(true); gl.disable(gl.BLEND); }
      gl.bindVertexArray(null);
    };
  }
  const api = { eye, KINDS, RARITIES, WEIGHTS, place, origin, scale, mesh, create }; if (typeof module !== 'undefined' && module.exports) module.exports = api; root.TerrainOddities = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
