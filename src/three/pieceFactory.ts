import * as THREE from 'three';
import { PieceColor, PieceType } from '../types/chess';
import { ChessMaterialBundle } from './materials';

interface SharedPieceGeometries {
  felt: THREE.CylinderGeometry;
  pawnBody: THREE.LatheGeometry;
  pawnCollar: THREE.TorusGeometry;
  pawnHead: THREE.SphereGeometry;
  rookBase: THREE.LatheGeometry;
  rookCapital: THREE.CylinderGeometry;
  rookCrenel: THREE.BoxGeometry;
  rookCap: THREE.CylinderGeometry;
  knightBase: THREE.LatheGeometry;
  knightCollar: THREE.TorusGeometry;
  knightHead: THREE.ExtrudeGeometry;
  knightEar: THREE.ConeGeometry;
  knightMane: THREE.BoxGeometry;
  bishopBase: THREE.LatheGeometry;
  bishopCollar: THREE.TorusGeometry;
  bishopMitre: THREE.LatheGeometry;
  bishopBand: THREE.TorusGeometry;
  bishopOrb: THREE.SphereGeometry;
  queenBase: THREE.LatheGeometry;
  queenCollar: THREE.TorusGeometry;
  queenSpike: THREE.ConeGeometry;
  queenDome: THREE.SphereGeometry;
  queenOrb: THREE.SphereGeometry;
  kingBase: THREE.LatheGeometry;
  kingCollar: THREE.TorusGeometry;
  kingCrown: THREE.CylinderGeometry;
  kingCross: THREE.ExtrudeGeometry;
  contactDisc: THREE.CircleGeometry;
  hitProxy: THREE.CylinderGeometry;
  dispose: () => void;
}

function safeComputeTangents(geo: THREE.BufferGeometry) {
  if (geo.attributes.uv && geo.attributes.normal && geo.index) {
    geo.computeTangents();
  }
}

function makeLathe(pts: [number, number][], segments = 28): THREE.LatheGeometry {
  const vecs = pts.map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(vecs, segments);
  geo.computeVertexNormals();
  safeComputeTangents(geo);
  return geo;
}

function buildKnightHeadGeometry(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.18, 0.0);
  s.quadraticCurveTo(-0.22, 0.24, -0.14, 0.44);
  s.quadraticCurveTo(-0.1, 0.56, -0.02, 0.64);
  s.lineTo(0.06, 0.64);
  // Forehead & snout facing +Z after rotation
  s.quadraticCurveTo(0.16, 0.58, 0.24, 0.42);
  s.quadraticCurveTo(0.28, 0.34, 0.21, 0.28);
  s.quadraticCurveTo(0.14, 0.28, 0.09, 0.34);
  s.quadraticCurveTo(0.06, 0.22, 0.14, 0.08);
  s.lineTo(0.17, 0.0);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.18,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.03,
    bevelSegments: 3,
    curveSegments: 14,
  });
  geo.center();
  // Orient shape so snout points toward +Z
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  safeComputeTangents(geo);
  return geo;
}

function buildKingCrossGeometry(): THREE.ExtrudeGeometry {
  const w = 0.042;
  const h = 0.13;
  const arm = 0.095;
  const s = new THREE.Shape();
  s.moveTo(-w, 0);
  s.lineTo(w, 0);
  s.lineTo(w, h * 0.46);
  s.lineTo(arm, h * 0.46);
  s.lineTo(arm, h * 0.72);
  s.lineTo(w, h * 0.72);
  s.lineTo(w, h);
  s.lineTo(-w, h);
  s.lineTo(-w, h * 0.72);
  s.lineTo(-arm, h * 0.72);
  s.lineTo(-arm, h * 0.46);
  s.lineTo(-w, h * 0.46);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.055,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.0275);
  geo.computeVertexNormals();
  safeComputeTangents(geo);
  return geo;
}

export function createSharedPieceGeometries(): SharedPieceGeometries {
  const felt = new THREE.CylinderGeometry(0.32, 0.33, 0.03, 28);

  const pawnBody = makeLathe([
    [0.0, 0.03],
    [0.31, 0.03],
    [0.31, 0.09],
    [0.24, 0.14],
    [0.2, 0.2],
    [0.14, 0.34],
    [0.11, 0.48],
    [0.15, 0.54],
    [0.09, 0.57],
    [0.0, 0.57],
  ]);
  const pawnCollar = new THREE.TorusGeometry(0.14, 0.025, 10, 24);
  const pawnHead = new THREE.SphereGeometry(0.15, 24, 18);

  const rookBase = makeLathe([
    [0.0, 0.03],
    [0.34, 0.03],
    [0.34, 0.1],
    [0.27, 0.17],
    [0.22, 0.24],
    [0.19, 0.56],
    [0.23, 0.68],
    [0.27, 0.74],
    [0.0, 0.74],
  ]);
  const rookCapital = new THREE.CylinderGeometry(0.28, 0.23, 0.1, 24);
  const rookCrenel = new THREE.BoxGeometry(0.1, 0.11, 0.09);
  const rookCap = new THREE.CylinderGeometry(0.2, 0.2, 0.04, 24);

  const knightBase = makeLathe([
    [0.0, 0.03],
    [0.34, 0.03],
    [0.34, 0.11],
    [0.27, 0.18],
    [0.24, 0.26],
    [0.0, 0.26],
  ]);
  const knightCollar = new THREE.TorusGeometry(0.22, 0.028, 10, 24);
  const knightHead = buildKnightHeadGeometry();
  const knightEar = new THREE.ConeGeometry(0.042, 0.12, 8);
  const knightMane = new THREE.BoxGeometry(0.055, 0.36, 0.09);

  const bishopBase = makeLathe([
    [0.0, 0.03],
    [0.34, 0.03],
    [0.34, 0.1],
    [0.26, 0.17],
    [0.2, 0.26],
    [0.14, 0.56],
    [0.17, 0.63],
    [0.0, 0.63],
  ]);
  const bishopCollar = new THREE.TorusGeometry(0.17, 0.026, 10, 24);
  const bishopMitre = makeLathe([
    [0.0, 0.0],
    [0.15, 0.02],
    [0.19, 0.12],
    [0.15, 0.24],
    [0.06, 0.33],
    [0.0, 0.35],
  ]);
  const bishopBand = new THREE.TorusGeometry(0.14, 0.018, 8, 24);
  const bishopOrb = new THREE.SphereGeometry(0.055, 16, 14);

  const queenBase = makeLathe([
    [0.0, 0.03],
    [0.37, 0.03],
    [0.37, 0.11],
    [0.29, 0.19],
    [0.22, 0.32],
    [0.16, 0.66],
    [0.21, 0.84],
    [0.26, 0.94],
    [0.0, 0.94],
  ]);
  const queenCollar = new THREE.TorusGeometry(0.21, 0.03, 10, 28);
  const queenSpike = new THREE.ConeGeometry(0.042, 0.15, 10);
  const queenDome = new THREE.SphereGeometry(0.17, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55);
  const queenOrb = new THREE.SphereGeometry(0.065, 18, 14);

  const kingBase = makeLathe([
    [0.0, 0.03],
    [0.38, 0.03],
    [0.38, 0.12],
    [0.3, 0.21],
    [0.24, 0.34],
    [0.17, 0.72],
    [0.24, 0.92],
    [0.27, 1.03],
    [0.0, 1.03],
  ]);
  const kingCollar = new THREE.TorusGeometry(0.22, 0.032, 10, 28);
  const kingCrown = new THREE.CylinderGeometry(0.26, 0.2, 0.16, 24);
  const kingCross = buildKingCrossGeometry();

  const contactDisc = new THREE.CircleGeometry(0.42, 24);
  const hitProxy = new THREE.CylinderGeometry(0.38, 0.38, 1.15, 12);

  return {
    felt,
    pawnBody,
    pawnCollar,
    pawnHead,
    rookBase,
    rookCapital,
    rookCrenel,
    rookCap,
    knightBase,
    knightCollar,
    knightHead,
    knightEar,
    knightMane,
    bishopBase,
    bishopCollar,
    bishopMitre,
    bishopBand,
    bishopOrb,
    queenBase,
    queenCollar,
    queenSpike,
    queenDome,
    queenOrb,
    kingBase,
    kingCollar,
    kingCrown,
    kingCross,
    contactDisc,
    hitProxy,
    dispose: () => {
      felt.dispose();
      pawnBody.dispose();
      pawnCollar.dispose();
      pawnHead.dispose();
      rookBase.dispose();
      rookCapital.dispose();
      rookCrenel.dispose();
      rookCap.dispose();
      knightBase.dispose();
      knightCollar.dispose();
      knightHead.dispose();
      knightEar.dispose();
      knightMane.dispose();
      bishopBase.dispose();
      bishopCollar.dispose();
      bishopMitre.dispose();
      bishopBand.dispose();
      bishopOrb.dispose();
      queenBase.dispose();
      queenCollar.dispose();
      queenSpike.dispose();
      queenDome.dispose();
      queenOrb.dispose();
      kingBase.dispose();
      kingCollar.dispose();
      kingCrown.dispose();
      kingCross.dispose();
      contactDisc.dispose();
      hitProxy.dispose();
    },
  };
}

export function createChessPieceMesh(
  type: PieceType,
  color: PieceColor,
  geos: SharedPieceGeometries,
  mats: ChessMaterialBundle
): THREE.Group {
  const group = new THREE.Group();
  const primary = color === 'w' ? mats.whitePrimary : mats.blackPrimary;
  const accent = color === 'w' ? mats.whiteAccent : mats.blackAccent;

  // 0. Grounded contact shadow / ambient occlusion disc
  const contactMesh = new THREE.Mesh(geos.contactDisc, mats.contactAo);
  contactMesh.rotation.x = -Math.PI / 2;
  contactMesh.position.y = 0.003;
  group.add(contactMesh);

  // 1. Felt base pad (bottom-center grounded at y = 0)
  const feltMesh = new THREE.Mesh(geos.felt, mats.feltBase);
  feltMesh.position.y = 0.015;
  feltMesh.receiveShadow = true;
  group.add(feltMesh);

  if (type === 'p') {
    const body = new THREE.Mesh(geos.pawnBody, primary);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    const collar = new THREE.Mesh(geos.pawnCollar, accent);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.54;
    collar.castShadow = true;
    group.add(collar);

    const head = new THREE.Mesh(geos.pawnHead, primary);
    head.position.y = 0.69;
    head.castShadow = true;
    head.receiveShadow = true;
    group.add(head);
  } else if (type === 'r') {
    const base = new THREE.Mesh(geos.rookBase, primary);
    base.castShadow = true;
    base.receiveShadow = true;
    group.add(base);

    const capital = new THREE.Mesh(geos.rookCapital, accent);
    capital.position.y = 0.77;
    capital.castShadow = true;
    group.add(capital);

    const cap = new THREE.Mesh(geos.rookCap, primary);
    cap.position.y = 0.83;
    group.add(cap);

    // 6 battlements
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const crenel = new THREE.Mesh(geos.rookCrenel, primary);
      crenel.position.set(Math.cos(ang) * 0.21, 0.88, Math.sin(ang) * 0.21);
      crenel.rotation.y = -ang;
      crenel.castShadow = true;
      group.add(crenel);
    }
  } else if (type === 'n') {
    const base = new THREE.Mesh(geos.knightBase, primary);
    base.castShadow = true;
    base.receiveShadow = true;
    group.add(base);

    const collar = new THREE.Mesh(geos.knightCollar, accent);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.26;
    collar.castShadow = true;
    group.add(collar);

    const headGroup = new THREE.Group();
    const head = new THREE.Mesh(geos.knightHead, primary);
    head.position.set(0, 0.59, 0.02);
    head.castShadow = true;
    head.receiveShadow = true;
    headGroup.add(head);

    // Pair of sculpted ears
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(geos.knightEar, primary);
      ear.position.set(side * 0.06, 0.94, -0.05);
      ear.rotation.x = -0.25;
      ear.rotation.z = -side * 0.15;
      ear.castShadow = true;
      headGroup.add(ear);
    }

    // Accent mane ridge along back of neck
    const mane = new THREE.Mesh(geos.knightMane, accent);
    mane.position.set(0, 0.58, -0.15);
    mane.rotation.x = 0.22;
    mane.castShadow = true;
    headGroup.add(mane);

    // Face opposing side (+Z for Black facing rank 1, -Z for White facing rank 8)
    headGroup.rotation.y = color === 'w' ? Math.PI : 0;
    group.add(headGroup);
  } else if (type === 'b') {
    const base = new THREE.Mesh(geos.bishopBase, primary);
    base.castShadow = true;
    base.receiveShadow = true;
    group.add(base);

    const collar = new THREE.Mesh(geos.bishopCollar, accent);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.62;
    collar.castShadow = true;
    group.add(collar);

    const mitre = new THREE.Mesh(geos.bishopMitre, primary);
    mitre.position.y = 0.63;
    mitre.castShadow = true;
    mitre.receiveShadow = true;
    group.add(mitre);

    const band = new THREE.Mesh(geos.bishopBand, accent);
    band.position.set(0, 0.8, 0.02);
    band.rotation.x = Math.PI / 2 - 0.55;
    group.add(band);

    const orb = new THREE.Mesh(geos.bishopOrb, accent);
    orb.position.y = 1.02;
    orb.castShadow = true;
    group.add(orb);
  } else if (type === 'q') {
    const base = new THREE.Mesh(geos.queenBase, primary);
    base.castShadow = true;
    base.receiveShadow = true;
    group.add(base);

    const collar = new THREE.Mesh(geos.queenCollar, accent);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.84;
    collar.castShadow = true;
    group.add(collar);

    const dome = new THREE.Mesh(geos.queenDome, primary);
    dome.position.y = 0.92;
    dome.castShadow = true;
    group.add(dome);

    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const spike = new THREE.Mesh(geos.queenSpike, accent);
      spike.position.set(Math.cos(ang) * 0.21, 1.01, Math.sin(ang) * 0.21);
      spike.rotation.z = -Math.cos(ang) * 0.18;
      spike.rotation.x = Math.sin(ang) * 0.18;
      spike.castShadow = true;
      group.add(spike);
    }

    const orb = new THREE.Mesh(geos.queenOrb, accent);
    orb.position.y = 1.13;
    orb.castShadow = true;
    group.add(orb);
  } else {
    // King
    const base = new THREE.Mesh(geos.kingBase, primary);
    base.castShadow = true;
    base.receiveShadow = true;
    group.add(base);

    const collar = new THREE.Mesh(geos.kingCollar, accent);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.92;
    collar.castShadow = true;
    group.add(collar);

    const crown = new THREE.Mesh(geos.kingCrown, primary);
    crown.position.y = 1.08;
    crown.castShadow = true;
    group.add(crown);

    const cross = new THREE.Mesh(geos.kingCross, accent);
    cross.position.y = 1.15;
    cross.castShadow = true;
    group.add(cross);
  }

  // Invisible hit proxy on layer 1 for crisp raycasting
  const hitMesh = new THREE.Mesh(
    geos.hitProxy,
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitMesh.position.y = 0.58;
  hitMesh.layers.set(1);
  hitMesh.userData.isPieceProxy = true;
  group.add(hitMesh);

  return group;
}
