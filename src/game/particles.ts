import * as THREE from 'three';

interface ParticleSlot {
  active: boolean;
  life: number;
  maxLife: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  r: number;
  g: number;
  b: number;
}

export class ParticlePool {
  public readonly points: THREE.Points;
  private readonly slots: ParticleSlot[];
  private readonly positions: Float32Array;
  private readonly colors: Float32Array;
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.PointsMaterial;
  private cursor = 0;

  constructor(maxParticles: number, spriteTexture: THREE.Texture) {
    this.slots = Array.from({ length: maxParticles }, () => ({
      active: false,
      life: 0,
      maxLife: 1,
      x: 0,
      y: -100,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      r: 1,
      g: 1,
      b: 1,
    }));

    this.positions = new Float32Array(maxParticles * 3);
    this.colors = new Float32Array(maxParticles * 3);
    for (let i = 0; i < maxParticles; i++) {
      this.positions[i * 3 + 1] = -100;
    }

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));

    this.material = new THREE.PointsMaterial({
      size: 0.42,
      map: spriteTexture,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    });

    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
  }

  public spawnBurst(
    x: number,
    y: number,
    z: number,
    count: number,
    r: number,
    g: number,
    b: number,
    speed = 4.5,
    life = 0.55
  ): void {
    const len = this.slots.length;
    for (let i = 0; i < count; i++) {
      const slot = this.slots[this.cursor];
      this.cursor = (this.cursor + 1) % len;
      slot.active = true;
      slot.life = 0;
      slot.maxLife = life * (0.75 + Math.random() * 0.5);
      slot.x = x + (Math.random() - 0.5) * 0.35;
      slot.y = y + (Math.random() - 0.5) * 0.35;
      slot.z = z + (Math.random() - 0.5) * 0.35;
      const theta = Math.random() * Math.PI * 2;
      const up = 0.3 + Math.random() * 0.9;
      const spd = speed * (0.5 + Math.random() * 0.7);
      slot.vx = Math.cos(theta) * spd;
      slot.vy = up * spd;
      slot.vz = Math.sin(theta) * spd;
      slot.r = r;
      slot.g = g;
      slot.b = b;
    }
  }

  /**
   * Emits a low-profile horizontal dust ring at the runner's feet for jump takeoff and landing impact.
   */
  public spawnDustPuff(
    x: number,
    y: number,
    z: number,
    count: number,
    spreadSpeed = 3.0,
    life = 0.42,
    r = 0.96,
    g = 0.88,
    b = 0.82
  ): void {
    const len = this.slots.length;
    for (let i = 0; i < count; i++) {
      const slot = this.slots[this.cursor];
      this.cursor = (this.cursor + 1) % len;
      slot.active = true;
      slot.life = 0;
      slot.maxLife = life * (0.75 + Math.random() * 0.45);
      slot.x = x + (Math.random() - 0.5) * 0.45;
      slot.y = y + Math.random() * 0.08;
      slot.z = z + (Math.random() - 0.5) * 0.35;

      const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      const horizSpeed = spreadSpeed * (0.6 + Math.random() * 0.55);
      slot.vx = Math.cos(angle) * horizSpeed;
      slot.vy = 0.6 + Math.random() * (spreadSpeed * 0.45);
      slot.vz = Math.sin(angle) * horizSpeed;
      slot.r = r;
      slot.g = g;
      slot.b = b;
    }
  }

  public update(dt: number, worldScrollSpeed: number): void {
    let anyDirty = false;
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      if (!s.active) continue;
      anyDirty = true;
      s.life += dt;
      if (s.life >= s.maxLife) {
        s.active = false;
        this.positions[i * 3 + 1] = -100;
        continue;
      }
      s.vy -= 9.8 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += (s.vz + worldScrollSpeed * 0.35) * dt;

      const fade = 1 - s.life / s.maxLife;
      const idx = i * 3;
      this.positions[idx] = s.x;
      this.positions[idx + 1] = s.y;
      this.positions[idx + 2] = s.z;
      this.colors[idx] = s.r * fade;
      this.colors[idx + 1] = s.g * fade;
      this.colors[idx + 2] = s.b * fade;
    }
    if (anyDirty) {
      this.geometry.attributes.position.needsUpdate = true;
      this.geometry.attributes.color.needsUpdate = true;
    }
  }

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
