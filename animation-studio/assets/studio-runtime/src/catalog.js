export const styles = {
  'stick-2d': {label:'2D stick figure', family:'flat', stick:true, material:'flat'},
  'cutout-2d': {label:'2D cutout', family:'flat', material:'flat'},
  'frame-sequence-2d': {label:'2D frame sequence', family:'flat', material:'flat', sequence:true},
  'illustrated-25d': {label:'2.5D illustrated', family:'puppet', material:'toon'},
  'low-poly': {label:'Low-poly 3D', family:'volume', material:'faceted'},
  'blocky': {label:'Blocky 3D', family:'volume', shape:'block', material:'matte'},
  'voxel': {label:'Voxel 3D', family:'volume', shape:'voxel', material:'matte'},
  'cel-shaded': {label:'Cel-shaded 3D', family:'volume', material:'toon'},
  'clay': {label:'Clay-style 3D', family:'volume', material:'clay'},
  'rounded': {label:'Rounded cartoon 3D', family:'volume', material:'matte'}
};
export const directions = {
  day: {sky:'#9ac7d0', key:'#fff0c6', fill:'#b8d9f3', ground:'#9a7860', strength:2.0, ambient:1.6, position:[-4,6,3]},
  golden: {sky:'#e4b989', key:'#ffd3a0', fill:'#a3b6d3', ground:'#826451', strength:2.5, ambient:1.85, position:[-6,4,3]},
  night: {sky:'#263856', key:'#b6caff', fill:'#9eaed8', ground:'#77728c', strength:1.65, ambient:1.85, position:[-3,5,4]},
  interior: {sky:'#b7a18a', key:'#ffe3b6', fill:'#cadcf0', ground:'#88664e', strength:2.2, ambient:1.7, position:[-3,5,4]},
  drama: {sky:'#74718b', key:'#ffc990', fill:'#8293c9', ground:'#67566e', strength:2.4, ambient:1.05, position:[-5,4,2.2]}
};
export const cameraPresets = {
  establishing:{distance:11, y:1.3, height:2.0, angle:0, framing:'full'},
  wide:{distance:11.5, y:1.2, height:.5, angle:0, framing:'full'},
  medium:{distance:8.2, y:1.32, height:.25, angle:0, framing:'full'},
  close:{distance:3.9, y:1.85, height:.15, angle:0, framing:'portrait'},
  'extreme-close':{distance:3.35, y:1.91, height:0, angle:0, framing:'face'},
  'low-angle':{distance:7.4, y:1.25, height:-.65, angle:0, framing:'full'},
  'high-angle':{distance:7.8, y:1.2, height:1.7, angle:0, framing:'full'},
  'over-shoulder':{distance:7.0, y:1.3, height:.45, angle:.30, framing:'full'},
  insert:{distance:4.5,y:1.15,height:.35,angle:0,framing:'detail'},
  orbit:{distance:7.8,y:1.3,height:.45,angle:.2,framing:'full'}
};
export const cameraMoves = ['static','push','pull','slide-left','slide-right','follow','orbit'];
export const actions = ['idle','walk','wave','point','talk','react','sad','celebrate','offer','receive','hold','read','sit','run','nod','listen','cry','think'];
export const expressions = ['neutral','happy','surprised','sad','angry','worried','tired','determined','laughing'];
export const worlds = ['street','room','court','school','market','office','terminal'];
export const propIds = ['paper','book','bag','phone','basket','cup','ball','umbrella'];
export const hairStyles = ['short','side-part','bun','long','elder','cap'];
export const outfits = ['casual','school','apron','hoodie','work'];
export const mouthShapes = ['neutral','closed','open','round','wide','teeth'];
export const mix = (a,b,t) => a+(b-a)*t;
export const smooth = t => {t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
