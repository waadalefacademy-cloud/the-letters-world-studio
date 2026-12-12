
const canvas = document.getElementById("videoCanvas");
const ctx = canvas.getContext("2d");

const audio = document.getElementById("audio");
const status = document.getElementById("status");

const character = new Image();
character.src = "./character.webp.png";

let audioContext;
let analyser;
let audioSource;
let audioDestination;
let audioReady = false;
let audioUrl;

character.onload = () => {
  draw();
};

character.onerror = () => {
  status.textContent = "Character image not found!";
};

function draw(time = 0) {
  const t = time / 1000;

  ctx.clearRect(0, 0, 900, 900);

  ctx.fillStyle = "#F4F6C8";
  ctx.fillRect(0, 0, 900, 900);

  let volume = 0;

  if (analyser && !audio.paused) {
    const data = new Uint8Array(analyser.fftSize);
    analyser.getByteTimeDomainData(data);

    let sum = 0;

    for (const sample of data) {
      const value = (sample - 128) / 128;
      sum += value * value;
    }

    volume = Math.sqrt(sum / data.length);
  }

  // Whole character animation
  const talking = audioReady && !audio.paused;

  const bounce = Math.sin(t * 3) * 9;
  const sway = Math.sin(t * 1.8) * 0.055;
  const breathing = Math.sin(t * 2.5) * 0.018;

  const energy = Math.min(volume * 5, 1);

  const rotation = sway + Math.sin(t * 7) * energy * 0.035;

  const scaleX = 1 + breathing + energy * 0.015;
  const scaleY = 1 - breathing + energy * 0.025;

  ctx.save();

  ctx.translate(450, 450 + bounce);
  ctx.rotate(rotation);
  ctx.scale(scaleX, scaleY);
  ctx.translate(-450, -450);

  // Draw the whole book
  if (character.complete && character.naturalWidth) {
    ctx.drawImage(character, 0, 0, 900, 900);
  }

  // Animated mouth
  const x = 900 * 0.515;
  const y = 900 * 0.535;

  const opening = Math.min(volume * 12, 1);

  const gradient = ctx.createRadialGradient(
    x, y, 5, x, y, 90
  );

  gradient.addColorStop(0, "#9276B5");
  gradient.addColorStop(1, "#A38BC0");

  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.ellipse(x, y, 68, 43, -0.08, 0, Math.PI * 2);
  ctx.fill();

  if (opening > 0.035) {
    ctx.fillStyle = "#512D46";

    ctx.beginPath();

    ctx.ellipse(
      x,
      y + 3,
      37 + opening * 13,
      3 + opening * 37,
      0,
      0,
      Math.PI * 2
    );

    ctx.fill();

    ctx.fillStyle = "#E98C9B";
    ctx.beginPath();

    ctx.ellipse(
      x,
      y + 20,
      23,
      12,
      0,
      0,
      Math.PI * 2
    );

    ctx.fill();

  } else {
    ctx.strokeStyle = "#512D46";
    ctx.lineWidth = 5;

    ctx.beginPath();

    ctx.arc(
      x,
      y - 3,
      35,
      0.2,
      Math.PI - 0.2
    );

    ctx.stroke();
  }

  ctx.restore();

  requestAnimationFrame(draw);
}

// Upload voice
document.getElementById("audioFile")
.addEventListener("change", event => {

  const file = event.target.files[0];

  if (!file) return;

  if (audioUrl) {
    URL.revokeObjectURL(audioUrl);
  }

  audioUrl = URL.createObjectURL(file);
  audio.src = audioUrl;
  audioReady = true;

  status.textContent = "Voice uploaded successfully! 💜";
});

// Audio setup
async function setupAudio() {

  if (!audioContext) {

    audioContext = new AudioContext();

    analyser = audioContext.createAnalyser();
    analyser.fftSize = 512;

    audioDestination =
      audioContext.createMediaStreamDestination();

    audioSource =
      audioContext.createMediaElementSource(audio);

    audioSource.connect(analyser);

    analyser.connect(audioContext.destination);
    analyser.connect(audioDestination);
  }

  await audioContext.resume();
}

// Preview
document.getElementById("preview").onclick =
async () => {

  if (!audioReady) {
    status.textContent = "Upload a voice first!";
    return;
  }

  await setupAudio();

  audio.currentTime = 0;
  await audio.play();
};

// Export video
document.getElementById("export").onclick =
async () => {

  if (!audioReady) {
    status.textContent = "Upload a voice first!";
    return;
  }

  await setupAudio();

  const stream = canvas.captureStream(30);

  audioDestination.stream.getAudioTracks()
  .forEach(track => stream.addTrack(track));

  const recorder = new MediaRecorder(stream);
  const parts = [];

  recorder.ondataavailable = event => {
    if (event.data.size) {
      parts.push(event.data);
    }
  };

  recorder.onstop = () => {

    const video = new Blob(parts, {
      type: "video/webm"
    });

    const url = URL.createObjectURL(video);

    const link = document.getElementById("download");

    link.href = url;
    link.download = "The-Letters-World.webm";
    link.hidden = false;
    link.textContent = "Download your video 💜";

    status.textContent = "Your video is ready!";
  };

  audio.currentTime = 0;

  recorder.start();

  await audio.play();

  status.textContent = "Creating your animated video...";

  audio.onended = () => {

    if (recorder.state !== "inactive") {

      recorder.stop();

      stream.getTracks().forEach(track => track.stop());
    }
  };
};
