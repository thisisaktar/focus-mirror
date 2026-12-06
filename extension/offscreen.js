let audioContext;

chrome.runtime.onMessage.addListener((message) => {
  if (message.target !== "offscreen" || message.type !== "play-alarm") return;

  audioContext ||= new AudioContext();
  audioContext.resume().then(() => {
    const startAt = audioContext.currentTime;
    [880, 660, 880].forEach((frequency, index) => {
      const start = startAt + index * 0.28;
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.35, start + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.2);
      oscillator.connect(gain);
      gain.connect(audioContext.destination);
      oscillator.start(start);
      oscillator.stop(start + 0.21);
    });
  }).catch((error) => console.error("Could not start the focus alarm audio:", error));
});
