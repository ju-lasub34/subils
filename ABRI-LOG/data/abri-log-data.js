window.ABRI_LOG_DATA = {
  shelters: [
    { id: 'co1', name: 'Abri CO n°1', length: 8.5, width: 9.5, doorSide: 'bottom' },
    { id: 'co2', name: 'Abri CO n°2', length: 12, width: 4.5, doorSide: 'bottom' }
  ],
  models: [
    {
      id: 'cpr-th1-5t-tfa-c1',
      name: 'CPR-TH1-5T-TFA / C1',
      type: 'Casier',
      length: 1.326,
      width: 1.04,
      height: 0.979,
      volume: 1.35,
      payload: 'Charge utile 5 t',
      stackable: true,
      maxStack: 2,
      notes: 'Casier parois pleines. Empilage autorise a vide et sous conditions. Centre de gravite a maintenir centre.'
    },
    {
      id: 'cpr-th1r-5t-tfa-c1',
      name: 'CPR-TH1R-5T-TFA / C1',
      type: 'Casier',
      length: 1.326,
      width: 1.04,
      height: 0.979,
      volume: 1.35,
      payload: 'Charge utile 5 t',
      stackable: true,
      maxStack: 2,
      notes: 'Casier renforce. Empilage autorise a vide et sous conditions. Centre de gravite a maintenir centre.'
    },
    {
      id: 'cpr-th2-5t-tfa-c2',
      name: 'CPR-TH2-5T-TFA / C2',
      type: 'Casier',
      length: 2.72,
      width: 1.04,
      height: 0.979,
      volume: 2.77,
      payload: 'Charge utile 5 t',
      stackable: true,
      maxStack: 2,
      notes: 'Grand casier parois pleines. Empilage autorise a vide et sous conditions.'
    },
    {
      id: 'cpr-th1-5t-tfa-c5',
      name: 'CPR-TH1-5T-TFA / C5',
      type: 'Casier',
      length: 1.326,
      width: 1.04,
      height: 0.489,
      volume: 0.67,
      payload: 'Charge utile 5 t',
      stackable: true,
      maxStack: 2,
      notes: 'Demi-casier parois pleines. Empilage autorise a vide et sous conditions.'
    },
    {
      id: 'd1-fut-200l',
      name: 'D1 - Fut 200 L a collier boulonne',
      type: 'Fut',
      length: 0.61,
      width: 0.61,
      height: 0.88,
      volume: 0.213,
      payload: 'Masse charge 400 kg / CMU 370 kg',
      stackable: true,
      maxStack: 2,
      notes: 'Diametre 610 mm. Empilage vide 4 niveaux, plein 2 niveaux.'
    },
    {
      id: 'd3-fut-223l',
      name: 'D3 - Fut 223 L a collier a levier',
      type: 'Fut',
      length: 0.61,
      width: 0.61,
      height: 0.913,
      volume: 0.223,
      payload: 'Masse charge 400 kg / CMU 382 kg',
      stackable: true,
      maxStack: 2,
      notes: 'Diametre 610 mm. Empilage vide 4 niveaux, plein 2 niveaux.'
    },
    {
      id: 'j1-j4-gvrs-1m3',
      name: 'J1/J2/J3/J4 - GVRS 1 m3',
      type: 'Big-Bag',
      length: 0.91,
      width: 0.91,
      height: 1,
      volume: 1,
      payload: 'Charge admissible 1995 kg / masse charge 2000 kg',
      stackable: false,
      maxStack: 1,
      notes: 'Big-Bag TFA vrac. Controle visuel obligatoire, fermeture par chignon et ligature. Col de cygne interdit.'
    },
    {
      id: 'i2-caisson-533',
      name: 'I2 - Caisson 5,33 m3',
      type: 'Caisson',
      length: 2.72,
      width: 2,
      height: 0.979,
      volume: 5.33,
      payload: 'CMU 9342 kg / charge utile 10 t',
      stackable: false,
      maxStack: 1,
      notes: 'Caisson injectable. Ouverture et fermeture par boulonnage du couvercle.'
    },
    {
      id: 'i1-caisson-135',
      name: 'I1 - Caisson 1,35 m3',
      type: 'Caisson',
      length: 1.321,
      width: 1.035,
      height: 0.975,
      volume: 1.35,
      payload: 'CMU 11765 kg / charge utile 12 t',
      stackable: false,
      maxStack: 1,
      notes: 'Caisson injectable. Filtre specifique avant expedition.'
    },
    {
      id: 'ms1-g1-t1-manurack',
      name: 'Manurack MS1-G1/T1',
      type: 'Manurack',
      length: 1.62,
      width: 1.36,
      height: 1.335,
      volume: 0,
      payload: 'Charge admissible 5000 kg / PTC 5180 kg',
      stackable: true,
      maxStack: 7,
      notes: 'Entreposage et manutention de colis. Gerbage jusqu a 7 niveaux a vide.'
    },
    {
      id: 'ms1-bb1-manubag',
      name: 'Manubag MS1-BB1',
      type: 'Support',
      length: 1.135,
      width: 1.135,
      height: 1.12,
      volume: 0,
      payload: 'Charge admissible 2000 kg / masse charge 2078 kg',
      stackable: false,
      maxStack: 1,
      notes: 'Support de manutention et stockage des GVRS Big-Bag.'
    }
  ],
  packages: [
    { id: 'p-cas-001', reference: 'CAS-001', shelterId: 'co1', modelId: 'cpr-th1-5t-tfa-c1', waste: 'Dechet alpha', entryDate: '2025-06-16', exitDate: '', status: 'present', x: 0.35, y: 0.35, stackId: 's-cas-001', comment: '' },
    { id: 'p-cas-002-a', reference: 'CAS-002', shelterId: 'co1', modelId: 'cpr-th1-5t-tfa-c1', waste: 'Dechet alpha', entryDate: '2025-06-16', exitDate: '', status: 'present', x: 1.9, y: 0.35, stackId: 's-cas-002', comment: '' },
    { id: 'p-cas-002-b', reference: 'CAS-002-B', shelterId: 'co1', modelId: 'cpr-th1-5t-tfa-c1', waste: 'Dechet alpha', entryDate: '2025-06-16', exitDate: '', status: 'present', x: 1.9, y: 0.35, stackId: 's-cas-002', comment: '' },
    { id: 'p-fut-014', reference: 'FUT-014', shelterId: 'co1', modelId: 'd1-fut-200l', waste: 'Dechet alpha', entryDate: '2025-06-17', exitDate: '', status: 'present', x: 0.45, y: 1.75, stackId: 's-fut-014', comment: '' },
    { id: 'p-fut-015', reference: 'FUT-015', shelterId: 'co1', modelId: 'd3-fut-223l', waste: 'Dechet beta', entryDate: '2025-06-17', exitDate: '', status: 'present', x: 1.35, y: 1.75, stackId: 's-fut-015', comment: '' },
    { id: 'p-i1-001', reference: 'I1-001', shelterId: 'co1', modelId: 'i1-caisson-135', waste: 'Dechet injectable', entryDate: '2025-06-15', exitDate: '', status: 'present', x: 3.35, y: 0.35, stackId: 's-i1-001', comment: '' }
  ],
  movements: [
    { id: 'm-1', kind: 'Entree', date: '2025-06-17', shelterId: 'co1', packageId: 'p-fut-014', reference: 'FUT-014', modelId: 'd1-fut-200l', waste: 'Dechet alpha', comment: '' },
    { id: 'm-2', kind: 'Entree', date: '2025-06-16', shelterId: 'co1', packageId: 'p-cas-002-a', reference: 'CAS-002', modelId: 'cpr-th1-5t-tfa-c1', waste: 'Dechet alpha', comment: 'pile 2/2' },
    { id: 'm-3', kind: 'Entree', date: '2025-06-15', shelterId: 'co1', packageId: 'p-i1-001', reference: 'I1-001', modelId: 'i1-caisson-135', waste: 'Dechet injectable', comment: '' }
  ]
};
