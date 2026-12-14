import * as THREE from 'three';
import { BoardMaterial, ChessSetStyle } from '../types/chess';
import {
  createBrushedMetalTexture,
  createContactShadowTexture,
  createMarbleTexture,
  createWoodTexture,
} from './proceduralTextures';

export interface ChessMaterialBundle {
  lightTile: THREE.MeshPhysicalMaterial;
  darkTile: THREE.MeshPhysicalMaterial;
  boardFrame: THREE.MeshStandardMaterial;
  boardTrim: THREE.MeshPhysicalMaterial;
  whitePrimary: THREE.MeshPhysicalMaterial;
  whiteAccent: THREE.MeshPhysicalMaterial;
  blackPrimary: THREE.MeshPhysicalMaterial;
  blackAccent: THREE.MeshPhysicalMaterial;
  feltBase: THREE.MeshStandardMaterial;
  contactAo: THREE.MeshBasicMaterial;
  dispose: () => void;
}

export function createChessMaterialBundle(
  boardMat: BoardMaterial,
  setStyle: ChessSetStyle,
  isSoftwareGl: boolean,
  maxAnisotropy: number
): ChessMaterialBundle {
  const texturesToDispose: THREE.Texture[] = [];

  // 1. 7 Board Themes (preserving Sapphire Blue & Ivory White as signature default)
  let lightTile: THREE.MeshPhysicalMaterial;
  let darkTile: THREE.MeshPhysicalMaterial;
  let boardFrame: THREE.MeshStandardMaterial;
  let boardTrim: THREE.MeshPhysicalMaterial;

  if (boardMat === 'Sapphire Blue') {
    const ivoryMarble = createMarbleTexture('#f5f0e2', '#d7d0bf', '#d4af37', 142, maxAnisotropy);
    const sapphireMarble = createMarbleTexture('#087ccb', '#0b4782', '#70bdf5', 242, maxAnisotropy);
    texturesToDispose.push(ivoryMarble, sapphireMarble);

    lightTile = new THREE.MeshPhysicalMaterial({
      map: ivoryMarble,
      roughness: 0.16,
      metalness: 0.05,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
    });
    darkTile = new THREE.MeshPhysicalMaterial({
      map: sapphireMarble,
      roughness: 0.14,
      metalness: 0.12,
      clearcoat: 0.92,
      clearcoatRoughness: 0.08,
    });
    boardFrame = new THREE.MeshStandardMaterial({
      color: 0x101c38,
      roughness: 0.28,
      metalness: 0.35,
    });
    boardTrim = new THREE.MeshPhysicalMaterial({
      color: 0xd4af37,
      roughness: 0.18,
      metalness: 0.94,
      anisotropy: 0.8,
    });
  } else if (boardMat === 'Royal Gold') {
    const goldBrush = createBrushedMetalTexture('#e6c269', '#fff2c8', 606, maxAnisotropy);
    const bronzeBrush = createBrushedMetalTexture('#3e2816', '#7d532b', 707, maxAnisotropy);
    texturesToDispose.push(goldBrush, bronzeBrush);

    lightTile = new THREE.MeshPhysicalMaterial({
      map: goldBrush,
      roughness: 0.18,
      metalness: 0.92,
      anisotropy: 0.85,
      clearcoat: 0.45,
    });
    darkTile = new THREE.MeshPhysicalMaterial({
      map: bronzeBrush,
      roughness: 0.24,
      metalness: 0.86,
      anisotropy: 0.8,
      clearcoat: 0.4,
    });
    boardFrame = new THREE.MeshStandardMaterial({
      color: 0x181310,
      roughness: 0.32,
      metalness: 0.55,
    });
    boardTrim = new THREE.MeshPhysicalMaterial({
      color: 0xf4cf6a,
      roughness: 0.15,
      metalness: 0.96,
      anisotropy: 0.85,
    });
  } else if (boardMat === 'Emerald Green') {
    const ivoryTex = createMarbleTexture('#f4f1e6', '#d2cebf', '#c9a646', 311, maxAnisotropy);
    const emeraldTex = createMarbleTexture('#135d42', '#0b3626', '#66c9a1', 312, maxAnisotropy);
    texturesToDispose.push(ivoryTex, emeraldTex);

    lightTile = new THREE.MeshPhysicalMaterial({
      map: ivoryTex,
      roughness: 0.16,
      metalness: 0.04,
      clearcoat: 0.85,
      clearcoatRoughness: 0.1,
    });
    darkTile = new THREE.MeshPhysicalMaterial({
      map: emeraldTex,
      roughness: 0.14,
      metalness: 0.08,
      clearcoat: 0.9,
      clearcoatRoughness: 0.1,
    });
    boardFrame = new THREE.MeshStandardMaterial({
      color: 0x0d2119,
      roughness: 0.3,
      metalness: 0.3,
    });
    boardTrim = new THREE.MeshPhysicalMaterial({
      color: 0xd4af37,
      roughness: 0.18,
      metalness: 0.94,
      anisotropy: 0.78,
    });
  } else if (boardMat === 'Obsidian Black') {
    const lightMarble = createMarbleTexture('#e8ebf2', '#b9c0cc', '#d4af37', 404, maxAnisotropy);
    const darkMarble = createMarbleTexture('#121622', '#263042', '#8c6b20', 505, maxAnisotropy);
    texturesToDispose.push(lightMarble, darkMarble);

    lightTile = new THREE.MeshPhysicalMaterial({
      map: lightMarble,
      roughness: 0.16,
      metalness: 0.06,
      clearcoat: 0.88,
      clearcoatRoughness: 0.1,
    });
    darkTile = new THREE.MeshPhysicalMaterial({
      map: darkMarble,
      roughness: 0.12,
      metalness: 0.18,
      clearcoat: 0.96,
      clearcoatRoughness: 0.06,
    });
    boardFrame = new THREE.MeshStandardMaterial({
      color: 0x080b14,
      roughness: 0.24,
      metalness: 0.45,
    });
    boardTrim = new THREE.MeshPhysicalMaterial({
      color: 0xd4af37,
      roughness: 0.16,
      metalness: 0.96,
      anisotropy: 0.8,
    });
  } else if (boardMat === 'Silver Platinum') {
    const silverBrush = createBrushedMetalTexture('#dde2eb', '#ffffff', 612, maxAnisotropy);
    const gunmetalBrush = createBrushedMetalTexture('#293342', '#4c5e75', 718, maxAnisotropy);
    texturesToDispose.push(silverBrush, gunmetalBrush);

    lightTile = new THREE.MeshPhysicalMaterial({
      map: silverBrush,
      roughness: 0.18,
      metalness: 0.92,
      anisotropy: 0.85,
      clearcoat: 0.45,
    });
    darkTile = new THREE.MeshPhysicalMaterial({
      map: gunmetalBrush,
      roughness: 0.22,
      metalness: 0.92,
      anisotropy: 0.85,
      clearcoat: 0.45,
    });
    boardFrame = new THREE.MeshStandardMaterial({
      color: 0x151c26,
      roughness: 0.28,
      metalness: 0.72,
    });
    boardTrim = new THREE.MeshPhysicalMaterial({
      color: 0xe2e8f0,
      roughness: 0.16,
      metalness: 0.95,
      anisotropy: 0.8,
    });
  } else if (boardMat === 'Classic Wood') {
    const lightWood = createWoodTexture('#e6d3b3', '#b89262', 101, maxAnisotropy);
    const darkWood = createWoodTexture('#4e3222', '#26140c', 202, maxAnisotropy);
    const frameWood = createWoodTexture('#2b1b12', '#170d08', 303, maxAnisotropy);
    texturesToDispose.push(lightWood, darkWood, frameWood);

    lightTile = new THREE.MeshPhysicalMaterial({
      map: lightWood,
      roughness: 0.34,
      metalness: 0.04,
      clearcoat: 0.45,
      clearcoatRoughness: 0.25,
    });
    darkTile = new THREE.MeshPhysicalMaterial({
      map: darkWood,
      roughness: 0.3,
      metalness: 0.05,
      clearcoat: 0.55,
      clearcoatRoughness: 0.2,
    });
    boardFrame = new THREE.MeshStandardMaterial({
      map: frameWood,
      roughness: 0.42,
      metalness: 0.08,
    });
    boardTrim = new THREE.MeshPhysicalMaterial({
      color: 0xd4af37,
      roughness: 0.22,
      metalness: 0.92,
      anisotropy: 0.75,
    });
  } else {
    // Crystal Glass
    lightTile = new THREE.MeshPhysicalMaterial({
      color: 0xdbeeff,
      roughness: 0.08,
      metalness: 0.05,
      transmission: isSoftwareGl ? 0 : 0.78,
      transparent: true,
      opacity: isSoftwareGl ? 0.65 : 0.95,
      ior: 1.52,
      thickness: 0.4,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    });
    darkTile = new THREE.MeshPhysicalMaterial({
      color: 0x087ccb,
      roughness: 0.12,
      metalness: 0.1,
      transmission: isSoftwareGl ? 0 : 0.65,
      transparent: true,
      opacity: isSoftwareGl ? 0.8 : 0.96,
      ior: 1.55,
      thickness: 0.5,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    });
    boardFrame = new THREE.MeshStandardMaterial({
      color: 0x101c38,
      roughness: 0.26,
      metalness: 0.65,
    });
    boardTrim = new THREE.MeshPhysicalMaterial({
      color: 0x8ecaff,
      roughness: 0.16,
      metalness: 0.9,
      anisotropy: 0.7,
    });
  }

  // 2. 6 Piece Collections
  let whitePrimary: THREE.MeshPhysicalMaterial;
  let whiteAccent: THREE.MeshPhysicalMaterial;
  let blackPrimary: THREE.MeshPhysicalMaterial;
  let blackAccent: THREE.MeshPhysicalMaterial;

  if (setStyle === 'Classic Staunton') {
    const boxwoodTex = createWoodTexture('#eed8ae', '#c8a675', 808, maxAnisotropy);
    const ebonyTex = createWoodTexture('#2c211c', '#140d0b', 909, maxAnisotropy);
    texturesToDispose.push(boxwoodTex, ebonyTex);

    whitePrimary = new THREE.MeshPhysicalMaterial({
      map: boxwoodTex,
      roughness: 0.42,
      metalness: 0.02,
      clearcoat: 0.35,
      clearcoatRoughness: 0.28,
    });
    whiteAccent = new THREE.MeshPhysicalMaterial({
      color: 0xc59b5c,
      roughness: 0.18,
      metalness: 0.85,
    });
    blackPrimary = new THREE.MeshPhysicalMaterial({
      map: ebonyTex,
      roughness: 0.38,
      metalness: 0.04,
      clearcoat: 0.45,
      clearcoatRoughness: 0.22,
    });
    blackAccent = new THREE.MeshPhysicalMaterial({
      color: 0xb98542,
      roughness: 0.16,
      metalness: 0.88,
    });
  } else if (setStyle === 'Marble') {
    const whiteMarble = createMarbleTexture('#f5f3ee', '#cac5bc', '#d4af37', 111, maxAnisotropy);
    const blackMarble = createMarbleTexture('#1c2430', '#4d5d73', '#d4af37', 112, maxAnisotropy);
    texturesToDispose.push(whiteMarble, blackMarble);

    whitePrimary = new THREE.MeshPhysicalMaterial({
      map: whiteMarble,
      roughness: 0.18,
      metalness: 0.04,
      clearcoat: 0.82,
      clearcoatRoughness: 0.1,
    });
    whiteAccent = new THREE.MeshPhysicalMaterial({
      color: 0xd4af37,
      roughness: 0.16,
      metalness: 0.94,
    });
    blackPrimary = new THREE.MeshPhysicalMaterial({
      map: blackMarble,
      roughness: 0.16,
      metalness: 0.08,
      clearcoat: 0.88,
      clearcoatRoughness: 0.08,
    });
    blackAccent = new THREE.MeshPhysicalMaterial({
      color: 0xd4af37,
      roughness: 0.16,
      metalness: 0.94,
    });
  } else if (setStyle === 'Crystal') {
    whitePrimary = new THREE.MeshPhysicalMaterial({
      color: 0xeaf4ff,
      roughness: 0.08,
      metalness: 0.04,
      transmission: isSoftwareGl ? 0 : 0.9,
      transparent: true,
      opacity: isSoftwareGl ? 0.72 : 1,
      ior: 1.56,
      thickness: 0.9,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
    });
    whiteAccent = new THREE.MeshPhysicalMaterial({
      color: 0xdbe4f0,
      roughness: 0.18,
      metalness: 0.94,
    });
    blackPrimary = new THREE.MeshPhysicalMaterial({
      color: 0x087ccb,
      roughness: 0.08,
      metalness: 0.08,
      transmission: isSoftwareGl ? 0 : 0.86,
      transparent: true,
      opacity: isSoftwareGl ? 0.8 : 1,
      ior: 1.65,
      thickness: 1.0,
      attenuationColor: new THREE.Color(0x0b356e),
      attenuationDistance: 1.4,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
    });
    blackAccent = new THREE.MeshPhysicalMaterial({
      color: 0xd4af37,
      roughness: 0.18,
      metalness: 0.95,
    });
  } else if (setStyle === 'Obsidian') {
    const alabasterTex = createMarbleTexture('#f3f1ec', '#cac5bc', '#d4af37', 111, maxAnisotropy);
    texturesToDispose.push(alabasterTex);

    whitePrimary = new THREE.MeshPhysicalMaterial({
      map: alabasterTex,
      roughness: 0.22,
      metalness: 0.05,
      clearcoat: 0.75,
      clearcoatRoughness: 0.12,
    });
    whiteAccent = new THREE.MeshPhysicalMaterial({
      color: 0xd4af37,
      roughness: 0.16,
      metalness: 0.94,
      anisotropy: 0.75,
    });
    blackPrimary = new THREE.MeshPhysicalMaterial({
      color: 0x10141c,
      roughness: 0.12,
      metalness: 0.42,
      clearcoat: 0.95,
      clearcoatRoughness: 0.06,
    });
    blackAccent = new THREE.MeshPhysicalMaterial({
      color: 0xe3b96c,
      roughness: 0.16,
      metalness: 0.96,
      anisotropy: 0.8,
    });
  } else if (setStyle === 'Metallic') {
    whitePrimary = new THREE.MeshPhysicalMaterial({
      color: 0xebeef4,
      roughness: 0.2,
      metalness: 0.88,
      anisotropy: 0.7,
      clearcoat: 0.35,
    });
    whiteAccent = new THREE.MeshPhysicalMaterial({
      color: 0xd4af37,
      roughness: 0.16,
      metalness: 0.96,
      anisotropy: 0.8,
    });
    blackPrimary = new THREE.MeshPhysicalMaterial({
      color: 0x222d3b,
      roughness: 0.22,
      metalness: 0.9,
      anisotropy: 0.72,
      clearcoat: 0.4,
    });
    blackAccent = new THREE.MeshPhysicalMaterial({
      color: 0x89b3e6,
      roughness: 0.16,
      metalness: 0.94,
      anisotropy: 0.8,
    });
  } else {
    // Royal King (Default signature Royal Ivory + Gold vs Royal Navy + Gold)
    whitePrimary = new THREE.MeshPhysicalMaterial({
      color: 0xf5f0e2,
      roughness: 0.22,
      metalness: 0.28,
      clearcoat: 0.65,
      clearcoatRoughness: 0.14,
    });
    whiteAccent = new THREE.MeshPhysicalMaterial({
      color: 0xd4af37,
      roughness: 0.15,
      metalness: 0.96,
      anisotropy: 0.82,
    });
    blackPrimary = new THREE.MeshPhysicalMaterial({
      color: 0x132242,
      roughness: 0.2,
      metalness: 0.58,
      anisotropy: 0.5,
      clearcoat: 0.7,
      clearcoatRoughness: 0.12,
    });
    blackAccent = new THREE.MeshPhysicalMaterial({
      color: 0xd4af37,
      roughness: 0.15,
      metalness: 0.96,
      anisotropy: 0.82,
    });
  }

  const feltBase = new THREE.MeshStandardMaterial({
    color: 0x102820,
    roughness: 0.94,
    metalness: 0.0,
  });

  const contactTex = createContactShadowTexture();
  texturesToDispose.push(contactTex);
  const contactAo = new THREE.MeshBasicMaterial({
    map: contactTex,
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });

  return {
    lightTile,
    darkTile,
    boardFrame,
    boardTrim,
    whitePrimary,
    whiteAccent,
    blackPrimary,
    blackAccent,
    feltBase,
    contactAo,
    dispose: () => {
      lightTile.dispose();
      darkTile.dispose();
      boardFrame.dispose();
      boardTrim.dispose();
      whitePrimary.dispose();
      whiteAccent.dispose();
      blackPrimary.dispose();
      blackAccent.dispose();
      feltBase.dispose();
      contactAo.dispose();
      texturesToDispose.forEach((t) => t.dispose());
    },
  };
}
