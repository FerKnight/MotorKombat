// Todo lo que se puede ampliar sin tocar el motor
export const RACE = { laps: 3, width: 18, samples: 400 };

// model: ruta opcional a un .glb (p. ej. 'assets/kart.glb'); si falla la carga se ve el kart de bloques
export const DRIVERS = [
  { name: 'Tú', color: 0x2fb8ff, speed: 38, model: 'assets/race-future.glb' },
  { name: 'Tuerca', color: 0xd9432f, speed: 34, model: 'assets/kart-oobi.glb' },
  { name: 'Doña Biela', color: 0xb45cff, speed: 35, model: 'assets/kart-oodi.glb' },
  { name: 'Chispas', color: 0x6fdc4a, speed: 36, model: 'assets/kart-ooli.glb' },
  { name: 'Óxido', color: 0xff7a1a, speed: 36.5, model: 'assets/kart-oopi.glb' },
  { name: 'Pistón', color: 0xeeeeee, speed: 37, model: 'assets/kart-oozi.glb' },
];

export const TRACKS = {
  desguace: {
    points: [[0,0],[0,70],[35,115],[90,100],[80,50],[120,10],[105,-55],[45,-45],[5,-70]],
    crates: [50, 150, 260, 360],
    presses: [90, 230, 330],
    // decorado: [archivo, altura]
    scenery: [['twisted-tree', 9], ['alien-tree', 7], ['low-poly-red-barn', 10], ['low-poly-open-barn', 9]],
    sky: 0x2a1d38, ground: 0x5a3b2e, road: 0x4a4652,
  },
};
