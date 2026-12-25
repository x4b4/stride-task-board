/** Two soft notes, played twice. Pitch in Hz, then seconds after the start. */
const NOTES = [[659, 0], [880, 0.2], [659, 1.1], [880, 1.3]] as const
const RING = 1.2
let shared: AudioContext | undefined

/**
 * Rings at a clock time, unless the returned function cancels it first.
 * The notes are booked on the audio clock, because browsers slow timers in tabs nobody is looking at.
 */
export function chimeAt(time: number): () => void {
  if (typeof AudioContext === 'undefined' || time <= Date.now()) return () => {}
  const audio = (shared ??= new AudioContext())
  let booked: OscillatorNode[] = []
  const clear = () => {
    for (const note of booked) {
      note.onended = null
      note.disconnect()
    }
    booked = []
  }
  const book = () => {
    clear()
    const wait = (time - Date.now()) / 1000
    if (stopped || wait <= 0) return
    booked = NOTES.map(([pitch, after]) => {
      const note = audio.createOscillator()
      const volume = audio.createGain()
      const at = audio.currentTime + wait + after
      note.frequency.value = pitch
      volume.gain.setValueAtTime(0, at)
      volume.gain.linearRampToValueAtTime(0.2, at + 0.02)
      volume.gain.exponentialRampToValueAtTime(0.001, at + RING)
      note.connect(volume).connect(audio.destination)
      note.start(at)
      note.stop(at + RING)
      return note
    })
    booked[booked.length - 1].onended = stop
  }
  // After a reload, browsers stay silent until a click or key. A sleeping computer stops the audio clock.
  const wake = () => {
    if (time > Date.now()) audio.resume().then(book, () => {})
  }
  const press = () => {
    if (audio.state !== 'running') wake()
  }
  let stopped = false
  const stop = () => {
    if (stopped) return
    stopped = true
    clear()
    document.removeEventListener('visibilitychange', wake)
    window.removeEventListener('pointerup', press)
    window.removeEventListener('keydown', press)
    void audio.suspend()
  }
  document.addEventListener('visibilitychange', wake)
  window.addEventListener('pointerup', press)
  window.addEventListener('keydown', press)
  wake()
  return stop
}
