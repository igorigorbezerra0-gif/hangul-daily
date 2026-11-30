/** Lift quiet speech locally. Keep the original encoding for normal levels,
 * silence, or formats the browser can play but cannot decode offline. */
export async function levelVoice(original: Blob): Promise<Blob> {
  try {
    const ctx = new OfflineAudioContext(1, 1, 32000)
    const audio = await ctx.decodeAudioData(await original.arrayBuffer())
    // Estimate a typical louder syllable. A tap at the start can be much
    // louder than the voice and would defeat a peak-only volume check.
    const windowSize = Math.max(1, Math.round(audio.sampleRate * 0.04))
    const levels: number[] = []
    for (let c = 0; c < audio.numberOfChannels; c++) {
      const samples = audio.getChannelData(c)
      for (let start = 0; start < samples.length; start += windowSize) {
        const end = Math.min(samples.length, start + windowSize)
        let energy = 0
        for (let i = start; i < end; i++) energy += samples[i] * samples[i]
        const rms = Math.sqrt(energy / (end - start))
        if (rms >= 0.002) levels.push(rms)
      }
    }
    if (!levels.length) return original
    levels.sort((a, b) => a - b)
    const gain = Math.min(8, 0.12 / levels[Math.floor(levels.length * 0.75)])
    if (gain <= 1.1) return original
    const channels = audio.numberOfChannels
    const size = audio.length * channels * 2
    const bytes = new ArrayBuffer(44 + size)
    const v = new DataView(bytes)
    const word = (i: number, text: string) =>
      [...text].forEach((c, n) => v.setUint8(i + n, c.charCodeAt(0)))
    word(0, 'RIFF')
    v.setUint32(4, 36 + size, true)
    word(8, 'WAVEfmt ')
    v.setUint32(16, 16, true)
    v.setUint16(20, 1, true)
    v.setUint16(22, channels, true)
    v.setUint32(24, audio.sampleRate, true)
    v.setUint32(28, audio.sampleRate * channels * 2, true)
    v.setUint16(32, channels * 2, true)
    v.setUint16(34, 16, true)
    word(36, 'data')
    v.setUint32(40, size, true)
    for (let c = 0; c < channels; c++) {
      const samples = audio.getChannelData(c)
      for (let i = 0; i < samples.length; i++) {
        const value = samples[i] * gain
        const magnitude = Math.abs(value)
        const limited = magnitude <= 0.85 ? value : Math.sign(value) * (0.85 + 0.15 * Math.tanh((magnitude - 0.85) / 0.15))
        v.setInt16(44 + (i * channels + c) * 2, Math.round(limited * 32767), true)
      }
    }
    return new Blob([bytes], { type: 'audio/wav' })
  } catch {
    return original
  }
}
