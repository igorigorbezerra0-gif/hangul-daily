/** Lift quiet speech locally. Keep the original encoding for normal levels,
 * silence, or formats the browser can play but cannot decode offline. */
export async function levelVoice(original: Blob): Promise<Blob> {
  try {
    const ctx = new OfflineAudioContext(1, 1, 32000)
    const audio = await ctx.decodeAudioData(await original.arrayBuffer())
    let peak = 0
    for (let c = 0; c < audio.numberOfChannels; c++) {
      for (const value of audio.getChannelData(c)) peak = Math.max(peak, Math.abs(value))
    }
    if (peak < 0.002 || peak >= 0.45) return original
    const gain = Math.min(8, 0.8 / peak)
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
      for (let i = 0; i < samples.length; i++)
        v.setInt16(44 + (i * channels + c) * 2, Math.round(samples[i] * gain * 32767), true)
    }
    return new Blob([bytes], { type: 'audio/wav' })
  } catch {
    return original
  }
}
