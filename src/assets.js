// Every asset is inlined by esbuild, so the build works from file://, a web host and the APK alike.
import * as THREE from 'three';
import ground from '../assets/textures/ground.jpg';
import groundN from '../assets/textures/ground_n.jpg';
import metal from '../assets/textures/metal.jpg';
import metalN from '../assets/textures/metal_n.jpg';
import container from '../assets/textures/container.jpg';
import containerN from '../assets/textures/container_n.jpg';
import facade from '../assets/textures/facade.jpg';
import facadeE from '../assets/textures/facade_e.jpg';
import buy from '../audio/buy.mp3';
import click from '../audio/click.mp3';
import defeat from '../audio/defeat.mp3';
import die from '../audio/die.mp3';
import empty from '../audio/empty.mp3';
import enemy_shot from '../audio/enemy_shot.mp3';
import explosion from '../audio/explosion.mp3';
import headshot from '../audio/headshot.mp3';
import hit from '../audio/hit.mp3';
import hurt from '../audio/hurt.mp3';
import jump from '../audio/jump.mp3';
import music_battle from '../audio/music_battle.mp3';
import music_menu from '../audio/music_menu.mp3';
import pickup from '../audio/pickup.mp3';
import pistol from '../audio/pistol.mp3';
import reload from '../audio/reload.mp3';
import rifle from '../audio/rifle.mp3';
import roar from '../audio/roar.mp3';
import shotgun from '../audio/shotgun.mp3';
import smg from '../audio/smg.mp3';
import sniper from '../audio/sniper.mp3';
import victory from '../audio/victory.mp3';
import wave from '../audio/wave.mp3';
import { audio } from './audio.js';

const TEXTURES = { ground, groundN, metal, metalN, container, containerN, facade, facadeE };
const SOUNDS = { buy, click, defeat, die, empty, enemy_shot, explosion, headshot, hit, hurt, jump, music_battle, music_menu, pickup, pistol, reload, rifle, roar, shotgun, smg, sniper, victory, wave };
export const textures = {};

export async function loadAssets(onProgress) {
  const loader = new THREE.TextureLoader();
  const total = Object.keys(TEXTURES).length + Object.keys(SOUNDS).length;
  let done = 0;
  const tick = label => onProgress(++done / total, label);
  const jobs = Object.entries(TEXTURES).map(async ([k, url]) => {
    const t = await loader.loadAsync(url);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    if (!k.endsWith('N')) t.colorSpace = THREE.SRGBColorSpace;
    textures[k] = t; tick('Textures');
  });
  jobs.push(...Object.entries(SOUNDS).map(async ([k, url]) => {
    try { await audio.add(k, url); } catch (e) { console.warn('Sound failed:', k, e); }
    tick('Audio');
  }));
  await Promise.all(jobs);
}
