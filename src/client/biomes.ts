// How each kind of forest looks. Which part of a dungeon is which, and what stands there, is in shared/biomes.ts, in the same order.

const rgb = (color: string) => [1, 3, 5].map(k => parseInt(color.slice(k, k + 2), 16));

// grass, dirt: the ground, from dark to light. pines: which of PINES in forest.ts grow there. bushes: along the edges. shrubs: the plants to cut,
// which must be brighter than the ground. tuft: blades of grass, light and dark. litter: which small things lie around, see litter() in forest.ts.
// swamp: has shallow pools, which do not slow anyone. lies: remains on the ground. Their art is in scenery.ts.
export const BIOMES = [
  { // the pine forest, which also leads up to the castle
    grass: ['#2f5b40', '#356644', '#3d7048', '#487c4c'].map(rgb), dirt: ['#4c4a33', '#57523a', '#655d42'].map(rgb), pines: [0, 1, 2, 3, 4, 5],
    bushes: ['#356a42', '#2f6249', '#47703c', '#2c5a50'], shrubs: ['#55a045', '#419352', '#74a03f'], tuft: ['#86c060', '#356848'],
    flowers: ['#f6e9dc', '#f8e26a', '#c9a8f2', '#ff9ab0'], litter: [0, 1, 2, 3, 4], swamp: false,
    lies: ['camp', 'camp', 'bones', 'skeleton'],
  },
  { // a mossy swamp: yellow-green moss on dark, wet soil, with pools, ferns and mushrooms under old trees
    grass: ['#3a5a30', '#436533', '#4e7138', '#5c803f'].map(rgb), dirt: ['#37352a', '#403d2f', '#4c4837'].map(rgb), pines: [6, 7, 8, 9],
    bushes: ['#4f7434', '#416a38', '#5d7a36', '#3d6340'], shrubs: ['#86b848', '#6cae4a', '#9dbb4a'], tuft: ['#a9cc5c', '#45662f'],
    flowers: ['#f6e9dc', '#f6e9dc', '#f8e26a', '#f8e26a'], litter: [0, 0, 1, 4, 4], swamp: true,
    lies: ['bones', 'skeleton'],
  },
  { // a cold wood where the dead were buried: blue-green spruces on slate, and graves
    grass: ['#365550', '#3d5f59', '#476a62', '#55786e'].map(rgb), dirt: ['#454b52', '#50575f', '#5f676f'].map(rgb), pines: [10, 11, 12, 13],
    bushes: ['#33645f', '#2f5b5c', '#446f69', '#30555a'], shrubs: ['#55a394', '#4897a0', '#6fae9a'], tuft: ['#86bdb4', '#2f5c66'],
    flowers: ['#e8f0fa', '#a9c4f5', '#c9a8f2', '#e8f0fa'], litter: [2, 2, 3, 0, 2], swamp: false,
    lies: ['bones', 'bones', 'skeleton'],
  },
  { // larches, the conifers that turn gold, over dry grass, where a battle was fought long ago
    grass: ['#56582f', '#636335', '#716e3b', '#827c44'].map(rgb), dirt: ['#57432f', '#634d36', '#735b40'].map(rgb), pines: [14, 15, 16, 17],
    bushes: ['#6c6a34', '#5c6338', '#85692f', '#50603c'], shrubs: ['#b5a845', '#9aa647', '#c49a42'], tuft: ['#c4b25a', '#565a30'],
    flowers: ['#f8e26a', '#f6e9dc', '#f0a860', '#f8e26a'], litter: [3, 3, 4, 2, 4], swamp: false,
    lies: ['ribs', 'arrows', 'arrows', 'wheel', 'skeleton'],
  },
];
