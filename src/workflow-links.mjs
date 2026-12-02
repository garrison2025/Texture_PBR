// Route-level V2.3 workflow links. All targets are canonical static product paths.
const path = slug => `/${slug}/`;
const pbr = 'pbr-texture-generator';
const normal = 'normal-map-converter';
const preview = '3d-material-preview';
const seam = 'seamless-texture-generator';
const check = 'seamless-texture-checker';
const tiler = 'texture-tiler';
const gen = 'texture-generator';
const pack = 'pbr-channel-packer';
const atlas = 'texture-atlas-packer';
const sprite = 'sprite-sheet-maker';
const batch = 'batch-texture-converter';
const memory = 'texture-memory-calculator';
const compressor = 'texture-compressor';
const materials = {
  wood: ['tile', 'stone', 'carpet'],
  brick: ['stone', 'concrete', 'tile'],
  stone: ['brick', 'concrete', 'tile'],
  metal: ['plastic', 'concrete'],
  concrete: ['brick', 'stone', 'asphalt'],
  fabric: ['carpet', 'leather'],
  grass: ['asphalt', 'stone'],
  carpet: ['fabric', 'wood', 'leather'],
  leather: ['fabric', 'carpet'],
  tile: ['wood', 'stone', 'brick'],
  asphalt: ['concrete', 'grass', 'stone'],
  plastic: ['metal', 'leather'],
};
const rules = new Map();
const add = (slugs, related, guide) => {
  for (const slug of slugs) {
    if (rules.has(path(slug))) throw Error('Duplicate workflow rule: ' + slug);
    rules.set(path(slug), {
      related: related.filter(item => item !== slug).map(path),
      guide: path(`guides/${guide}`),
    });
  }
};
add(['normal-map-generator','bump-map-generator','height-map-generator'], [pbr,normal,'normal-map-generator','height-map-generator','bump-map-generator'], 'normal-maps');
add([normal], [pbr,'normal-map-generator',preview], 'normal-maps');
for (const [map, companion] of Object.entries({
  'displacement-map-generator': 'ao-map-generator',
  'ao-map-generator': 'displacement-map-generator',
  'roughness-map-generator': 'metallic-map-generator',
  'metallic-map-generator': 'specular-map-generator',
  'specular-map-generator': 'roughness-map-generator',
  'emission-map-generator': 'albedo-map-generator',
  'albedo-map-generator': 'emission-map-generator',
})) add([map], [pbr,normal,companion], 'pbr-maps');
for (const [material, neighbors] of Object.entries(materials))
  add([`textures/${material}`], [...neighbors.map(name => `textures/${name}`), gen,seam,tiler,pbr], 'pbr-maps');
add([seam,tiler,check], [seam,tiler,check,'texture-blender'], 'seamless-textures');
add(['texture-blender'], [seam,batch,pbr], 'seamless-textures');
add(['noise-texture-generator','voronoi-generator','pattern-generator','camouflage-pattern-generator'], [gen,tiler,pbr], 'seamless-textures');
add([gen], ['noise-texture-generator','pattern-generator','voronoi-generator','camouflage-pattern-generator',pbr], 'pbr-maps');
add([pack], [pbr,batch,preview], 'pbr-maps');
add([atlas], [sprite,compressor,memory], 'pbr-maps');
add([sprite], [atlas,compressor,batch], 'pbr-maps');
add([compressor], [batch,memory,atlas], 'pbr-maps');
add([memory], [compressor,atlas,batch], 'pbr-maps');
add([batch], [compressor,memory,pack], 'pbr-maps');
add([pbr], [preview,pack,normal], 'pbr-maps');
add([preview], [pbr,normal,pack], 'pbr-maps');
export const workflowLinks = rules;
export function validateWorkflowLinks(productPaths, guidePaths) {
  const product = new Set(productPaths), guides = new Set(guidePaths);
  if (rules.size !== product.size || [...rules.keys()].some(route => !product.has(route)))
    throw Error('Workflow link contract does not match the frozen product routes.');
  for (const [route, { related, guide }] of rules) {
    if (related.length < 2 || new Set(related).size !== related.length ||
        related.some(target => target === route || !product.has(target)) || !guides.has(guide))
      throw Error('Invalid workflow navigation for ' + route);
  }
}
