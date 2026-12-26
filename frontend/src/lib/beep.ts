let context: AudioContext | null = null;

/** A short sound for something new. Stays silent when the browser does not allow sound yet. */
export function beep() {
  try {
    context ??= new AudioContext();
    if (context.state === "suspended") void context.resume();
    const sound = context.createOscillator();
    const volume = context.createGain();
    const now = context.currentTime;
    sound.frequency.setValueAtTime(880, now);
    sound.frequency.setValueAtTime(1175, now + 0.12);
    volume.gain.setValueAtTime(0.25, now);
    volume.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    sound.connect(volume).connect(context.destination);
    sound.start(now);
    sound.stop(now + 0.4);
  } catch {
    // No sound on this device: the list still shows it.
  }
}
