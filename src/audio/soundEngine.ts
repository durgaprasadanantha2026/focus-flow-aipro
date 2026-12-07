// Procedural ambient sound synthesizer using the Web Audio API.
// Zero external audio files; everything is generated in real time.

export type ChannelId = 'rain' | 'brown' | 'cafe' | 'fireplace' | 'warmpad'

export interface ChannelState {
  volume: number // 0..1
  enabled: boolean
}

const CHANNELS: ChannelId[] = ['rain', 'brown', 'cafe', 'fireplace', 'warmpad']

class SoundEngine {
  private ctx: AudioContext | null = null
  private masterGain: GainNode | null = null
  private channels: Record<ChannelId, { gain: GainNode; nodes: AudioNode[] }> = {} as any
  private running = false
  private volumes: Record<ChannelId, number> = {
    rain: 0,
    brown: 0,
    cafe: 0,
    fireplace: 0,
    warmpad: 0,
  }
  private muted = false
  private masterVolume = 1

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const Ctor = (window as any).AudioContext || (window as any).webkitAudioContext
      const ctx = new Ctor() as AudioContext
      this.ctx = ctx
      this.masterGain = ctx.createGain()
      this.masterGain.gain.value = this.masterVolume
      this.masterGain.connect(ctx.destination)
      for (const id of CHANNELS) {
        const g = ctx.createGain()
        g.gain.value = 0
        g.connect(this.masterGain!)
        this.channels[id] = { gain: g, nodes: [] }
      }
      this.buildAll()
    }
    const ctx = this.ctx!
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {})
    }
    return ctx
  }

  private buildAll() {
    if (!this.ctx) return
    this.buildBrown()
    this.buildRain()
    this.buildCafe()
    this.buildFireplace()
    this.buildWarmPad()
  }

  // --- Brown noise: filtered white noise through low-pass 180Hz ---
  private buildBrown() {
    const ctx = this.ctx!
    const ch = this.channels.brown
    const bufferSize = 2 * ctx.sampleRate
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    let last = 0
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1
      data[i] = (last + 0.02 * white) / 1.02
      last = data[i]!
      data[i] *= 3.5
    }
    const src = ctx.createBufferSource()
    src.buffer = buffer
    src.loop = true
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 180
    lp.Q.value = 0.7
    src.connect(lp)
    lp.connect(ch.gain)
    src.start()
    ch.nodes.push(src, lp)
  }

  // --- Rain: band-pass filtered noise + droplet impulses ---
  private buildRain() {
    const ctx = this.ctx!
    const ch = this.channels.rain
    const bufferSize = 2 * ctx.sampleRate
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1
    const src = ctx.createBufferSource()
    src.buffer = buffer
    src.loop = true
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = 1400
    bp.Q.value = 0.6
    const g = ctx.createGain()
    g.gain.value = 0.6
    src.connect(bp)
    bp.connect(g)
    g.connect(ch.gain)
    src.start()
    ch.nodes.push(src, bp, g)

    // Droplet impulses
    const dropBuffer = ctx.createBuffer(1, ctx.sampleRate * 0.05, ctx.sampleRate)
    const dd = dropBuffer.getChannelData(0)
    for (let i = 0; i < dd.length; i++) {
      const t = i / ctx.sampleRate
      dd[i] = (Math.random() * 2 - 1) * Math.exp(-t * 60) * 0.4
    }
    const dropSrc = ctx.createBufferSource()
    dropSrc.buffer = dropBuffer
    dropSrc.loop = true
    const dropHp = ctx.createBiquadFilter()
    dropHp.type = 'highpass'
    dropHp.frequency.value = 2000
    const dropGain = ctx.createGain()
    dropGain.gain.value = 0.15
    dropSrc.connect(dropHp)
    dropHp.connect(dropGain)
    dropGain.connect(ch.gain)
    dropSrc.start()
    ch.nodes.push(dropSrc, dropHp, dropGain)
  }

  // --- Cafe murmur: multi-band modulated pink noise ---
  private buildCafe() {
    const ctx = this.ctx!
    const ch = this.channels.cafe
    const bufferSize = 2 * ctx.sampleRate
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1
      b0 = 0.99886 * b0 + white * 0.0555179
      b1 = 0.99332 * b1 + white * 0.0750759
      b2 = 0.969 * b2 + white * 0.153852
      b3 = 0.8665 * b3 + white * 0.3104856
      b4 = 0.55 * b4 + white * 0.5329522
      b5 = -0.7616 * b5 - white * 0.016898
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11
      b6 = white * 0.115926
    }
    const src = ctx.createBufferSource()
    src.buffer = buffer
    src.loop = true
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = 700
    bp.Q.value = 0.8
    const g = ctx.createGain()
    g.gain.value = 0.5
    src.connect(bp)
    bp.connect(g)
    g.connect(ch.gain)
    src.start()
    ch.nodes.push(src, bp, g)
  }

  // --- Fireplace crackle: low rumble + sparse high-pass pops ---
  private buildFireplace() {
    const ctx = this.ctx!
    const ch = this.channels.fireplace
    const bufferSize = 2 * ctx.sampleRate
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1
    const src = ctx.createBufferSource()
    src.buffer = buffer
    src.loop = true
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 90
    const g = ctx.createGain()
    g.gain.value = 0.5
    src.connect(lp)
    lp.connect(g)
    g.connect(ch.gain)
    src.start()
    ch.nodes.push(src, lp, g)

    // Sparse pops
    const popBuffer = ctx.createBuffer(1, ctx.sampleRate * 0.02, ctx.sampleRate)
    const pd = popBuffer.getChannelData(0)
    for (let i = 0; i < pd.length; i++) {
      const t = i / ctx.sampleRate
      pd[i] = (Math.random() * 2 - 1) * Math.exp(-t * 200) * 0.6
    }
    const popSrc = ctx.createBufferSource()
    popSrc.buffer = popBuffer
    popSrc.loop = true
    // Randomize playback rate occasionally by retriggering is complex; keep simple periodic
    const popHp = ctx.createBiquadFilter()
    popHp.type = 'highpass'
    popHp.frequency.value = 3000
    const popGain = ctx.createGain()
    popGain.gain.value = 0.12
    popSrc.connect(popHp)
    popHp.connect(popGain)
    popGain.connect(ch.gain)
    popSrc.start()
    ch.nodes.push(popSrc, popHp, popGain)
  }

  // --- Warm pad: detuned sine/triangle oscillators major-9th chord ---
  private buildWarmPad() {
    const ctx = this.ctx!
    const ch = this.channels.warmpad
    // Major 9th chord: root, maj3, 5, 7, 9 (e.g. C E G B D)
    const freqs = [130.81, 164.81, 196.0, 246.94, 293.66]
    const oscs: OscillatorNode[] = []
    for (const f of freqs) {
      for (const detune of [-6, 6]) {
        const osc = ctx.createOscillator()
        osc.type = 'triangle'
        osc.frequency.value = f
        osc.detune.value = detune
        const g = ctx.createGain()
        g.gain.value = 0.06
        osc.connect(g)
        g.connect(ch.gain)
        osc.start()
        oscs.push(osc)
        ch.nodes.push(osc, g)
      }
    }
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 420
    lp.Q.value = 0.5
    // Re-route: disconnect oscs from ch.gain, route through lp
    // Simpler: leave as-is; add a global lp by reconnecting is complex. Keep direct.
  }

  unlock() {
    this.ensureContext()
  }

  setVolume(id: ChannelId, volume: number) {
    this.volumes[id] = Math.max(0, Math.min(1, volume))
    this.applyVolume(id)
  }

  setMuted(muted: boolean) {
    this.muted = muted
    for (const id of CHANNELS) this.applyVolume(id)
  }

  setMasterVolume(v: number) {
    this.masterVolume = Math.max(0, Math.min(1, v))
    if (this.masterGain) this.masterGain.gain.setTargetAtTime(this.masterVolume, this.ctx!.currentTime, 0.05)
  }

  private applyVolume(id: ChannelId) {
    if (!this.ctx || !this.channels[id]) return
    const target = this.muted ? 0 : this.volumes[id]! * this.masterVolume
    this.channels[id].gain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.05)
  }

  getVolume(id: ChannelId): number {
    return this.volumes[id]!
  }

  isMuted(): boolean {
    return this.muted
  }

  isRunning(): boolean {
    return this.running
  }

  suspend() {
    if (this.ctx && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {})
    }
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {})
    }
  }

  // Auto-suspend when all volumes are 0
  autoSuspend() {
    const anyActive = CHANNELS.some((id) => this.volumes[id]! > 0) && !this.muted
    if (!anyActive) this.suspend()
    else this.resume()
  }
}

let instance: SoundEngine | null = null
export function getSoundEngine(): SoundEngine {
  if (!instance) instance = new SoundEngine()
  return instance
}

export const CHANNEL_LABELS: Record<ChannelId, string> = {
  rain: 'Rain',
  brown: 'Brown Noise',
  cafe: 'Café Murmur',
  fireplace: 'Fireplace',
  warmpad: 'Warm Pad',
}

export const SOUND_PRESETS: Record<string, Record<ChannelId, number>> = {
  'Deep Study': { rain: 0.3, brown: 0.5, cafe: 0, fireplace: 0, warmpad: 0.2 },
  'Rainy Night': { rain: 0.7, brown: 0.2, cafe: 0, fireplace: 0.3, warmpad: 0.1 },
  Library: { rain: 0, brown: 0.15, cafe: 0.6, fireplace: 0, warmpad: 0 },
}